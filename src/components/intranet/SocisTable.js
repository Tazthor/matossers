"use client";
import { useState, useMemo } from "react";
import {
  Table,
  Input,
  Badge,
  Button,
  Box,
  Flex,
  HStack,
  Checkbox,
  Text,
  Dialog,
  Portal,
  Link,
} from "@chakra-ui/react";
import {
  LuSearch,
  LuDownload,
  LuArrowUpDown,
  LuArrowUp,
  LuArrowDown,
  LuTrash2,
  LuChevronLeft,
  LuChevronRight,
  LuFilePen,
} from "react-icons/lu";
import { deleteSoci } from "../../app/utils/utils_intranet";

function getAltaTimestamp(alta) {
  if (alta instanceof Date) {
    const timestamp = alta.getTime();
    return Number.isNaN(timestamp) ? null : timestamp;
  }

  if (typeof alta !== "string") return null;

  const value = alta.trim();
  const localDateMatch = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const isoDateMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  const match = localDateMatch
    ? [value, localDateMatch[3], localDateMatch[2], localDateMatch[1]]
    : isoDateMatch;

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  if (isoDateMatch && value.includes("T")) {
    const timestamp = Date.parse(value);
    return Number.isNaN(timestamp) ? null : timestamp;
  }

  return date.getTime();
}

function compareSocis(a, b, sortConfig) {
  if (sortConfig.key === "alta") {
    const timeA = getAltaTimestamp(a.alta);
    const timeB = getAltaTimestamp(b.alta);

    if (timeA === null) return timeB === null ? 0 : 1;
    if (timeB === null) return -1;

    return sortConfig.direction === "asc" ? timeA - timeB : timeB - timeA;
  }

  let valA = a[sortConfig.key]?.toString().toLowerCase() || "";
  let valB = b[sortConfig.key]?.toString().toLowerCase() || "";

  if (sortConfig.key === "nom") {
    valA = `${a.nom} ${a.cognom}`.toLowerCase();
    valB = `${b.nom} ${b.cognom}`.toLowerCase();
  }

  if (valA < valB) return sortConfig.direction === "asc" ? -1 : 1;
  if (valA > valB) return sortConfig.direction === "asc" ? 1 : -1;
  return 0;
}

function getSociKey(soci) {
  return (soci.dni || soci.id || "").trim().toUpperCase();
}

export default function SocisTable({ data }) {
  const [filter, setFilter] = useState("");
  const [onlyActive, setOnlyActive] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [pageSize, setPageSize] = useState("Tots");
  const [currentPage, setCurrentPage] = useState(1);

  // 1. Primer filtrem i ordenem
  const filteredAndSortedData = useMemo(() => {
    let result = [...data];
    if (onlyActive) result = result.filter((c) => c.actiu === true);
    if (filter) {
      const searchStr = filter.toLowerCase();
      result = result.filter((c) =>
        `${c.nom} ${c.cognom} ${c.dni || ""} ${c.email || ""} ${c.tipus || ""}`
          .toLowerCase()
          .includes(searchStr),
      );
    }
    if (sortConfig.key) {
      result.sort((a, b) => compareSocis(a, b, sortConfig));
    }
    return result;
  }, [data, filter, onlyActive, sortConfig]);

  const groupedData = useMemo(() => {
    const sociByKey = new Map(
      filteredAndSortedData.map((soci) => [getSociKey(soci), soci]),
    );
    const familiarsByPrincipal = new Map();
    const principals = [];

    for (const soci of filteredAndSortedData) {
      const referencia = soci.sociReferenciaId?.trim().toUpperCase();
      const principal = referencia ? sociByKey.get(referencia) : null;

      if (principal && principal !== soci) {
        const principalKey = getSociKey(principal);
        const familiars = familiarsByPrincipal.get(principalKey) || [];
        familiars.push(soci);
        familiarsByPrincipal.set(principalKey, familiars);
      } else {
        principals.push(soci);
      }
    }

    if (sortConfig.key) {
      principals.sort((a, b) => compareSocis(a, b, sortConfig));
    }

    return principals.map((principal) => ({
      principal,
      familiars: (familiarsByPrincipal.get(getSociKey(principal)) || []).sort(
        (a, b) => compareSocis(a, b, { key: "nom", direction: "asc" }),
      ),
    }));
  }, [filteredAndSortedData, sortConfig]);

  const paginatedGroups = useMemo(() => {
    if (pageSize === "Tots") return [groupedData];

    const limit = parseInt(pageSize, 10);
    const pages = [];
    let page = [];
    let pageRows = 0;

    for (const group of groupedData) {
      const groupSize = 1 + group.familiars.length;
      if (page.length > 0 && pageRows + groupSize > limit) {
        pages.push(page);
        page = [];
        pageRows = 0;
      }
      page.push(group);
      pageRows += groupSize;
    }

    if (page.length > 0) pages.push(page);
    return pages.length > 0 ? pages : [[]];
  }, [groupedData, pageSize]);

  const totalPages = paginatedGroups.length;

  const validatedPage = Math.min(currentPage, totalPages);
  const currentGroups = paginatedGroups[validatedPage - 1] || [];
  const currentSociCount = currentGroups.reduce(
    (count, group) => count + 1 + group.familiars.length,
    0,
  );

  // FUNCIONS DE CONTROL (Ara gestionen el reset de pàgina directament)
  const handleFilterChange = (e) => {
    setFilter(e.target.value);
    setCurrentPage(1);
  };

  const handleActiveChange = (e) => {
    setOnlyActive(!!e.checked);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (e) => {
    setPageSize(e.target.value);
    setCurrentPage(1);
  };

  const downloadJSON = () => {
    const fileName = `llistat_socis_${new Date().toISOString().slice(0, 10)}.json`;
    const jsonStr = JSON.stringify(filteredAndSortedData, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadCSV = () => {
    if (!filteredAndSortedData || filteredAndSortedData.length === 0) return;
    const keys = Object.keys(filteredAndSortedData[0]);
    const csvRows = [];
    csvRows.push(keys.join(","));
    for (const row of filteredAndSortedData) {
      const values = keys.map((key) => {
        const val = row[key] !== undefined && row[key] !== null ? row[key] : "";
        const escaped = String(val).replace(/"/g, '""');
        return `"${escaped}"`;
      });
      csvRows.push(values.join(","));
    }

    const csvStr = csvRows.join("\n");
    const fileName = `llistat_socis_${new Date().toISOString().slice(0, 10)}.csv`;
    const blob = new Blob([csvStr], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Box
      bg="white"
      p={4}
      borderRadius="lg"
      shadow="sm"
      borderWidth="1px"
      borderColor="border.subtle"
    >
      <Flex mb={4} justify="space-between" align="center" gap={4} wrap="wrap">
        <HStack gap={3}>
          <Button size="sm" onClick={downloadJSON}>
            <LuDownload /> Exportar JSON
          </Button>
          <Button size="sm" onClick={downloadCSV}>
            <LuDownload /> Exportar CSV
          </Button>
        </HStack>

        <HStack gap={4}>
          <Flex align="center" gap={2}>
            <Text fontSize="xs" fontWeight="medium">
              Mostrar registres:
            </Text>
            <select
              value={pageSize}
              onChange={handlePageSizeChange}
              style={{
                fontSize: "12px",
                border: "1px solid #E2E8F0",
                borderRadius: "4px",
                padding: "2px 8px",
              }}
            >
              <option value="10">10</option>
              <option value="50">50</option>
              <option value="100">100</option>
              <option value="Tots">Tots</option>
            </select>
          </Flex>

          <Checkbox.Root
            checked={onlyActive}
            onCheckedChange={handleActiveChange}
          >
            <Checkbox.HiddenInput />
            <Checkbox.Control />
            <Checkbox.Label fontSize="sm" cursor="pointer" userSelect="none">
              Només actius
            </Checkbox.Label>
          </Checkbox.Root>
          <HStack gap={2} maxW="350px" flex="1" px={3} py={1} borderRadius="md">
            <LuSearch color="gray" />
            <Input
              placeholder="Cerca..."
              value={filter}
              onChange={handleFilterChange}
              size="sm"
              variant="plain"
            />
          </HStack>
        </HStack>
      </Flex>

      <Box overflowX="auto">
        <Table.Root size="sm" variant="line" interactive>
          <Table.Header bg="bg.subtle">
            <Table.Row>
              <Table.ColumnHeader
                cursor="pointer"
                onClick={() => {
                  setSortConfig({
                    key: "nom",
                    direction: sortConfig.direction === "asc" ? "desc" : "asc",
                  });
                  setCurrentPage(1);
                }}
                userSelect="none"
              >
                <HStack gap={1}>
                  <Text>Nom Complet</Text>{" "}
                  {sortConfig.key === "nom" ? (
                    sortConfig.direction === "asc" ? (
                      <LuArrowUp />
                    ) : (
                      <LuArrowDown />
                    )
                  ) : (
                    <LuArrowUpDown style={{ opacity: 0.3 }} />
                  )}
                </HStack>
              </Table.ColumnHeader>
              <Table.ColumnHeader
                cursor="pointer"
                onClick={() => {
                  setSortConfig({
                    key: "email",
                    direction: sortConfig.direction === "asc" ? "desc" : "asc",
                  });
                  setCurrentPage(1);
                }}
                userSelect="none"
              >
                <HStack gap={1}>
                  <Text>Email</Text>{" "}
                  {sortConfig.key === "email" ? (
                    sortConfig.direction === "asc" ? (
                      <LuArrowUp />
                    ) : (
                      <LuArrowDown />
                    )
                  ) : (
                    <LuArrowUpDown style={{ opacity: 0.3 }} />
                  )}
                </HStack>
              </Table.ColumnHeader>
              <Table.ColumnHeader>Telèfon</Table.ColumnHeader>
              <Table.ColumnHeader
                cursor="pointer"
                onClick={() => {
                  setSortConfig({
                    key: "alta",
                    direction: sortConfig.direction === "asc" ? "desc" : "asc",
                  });
                  setCurrentPage(1);
                }}
                userSelect="none"
              >
                <HStack gap={1}>
                  <Text>Data d&apos;alta</Text>{" "}
                  {sortConfig.key === "alta" ? (
                    sortConfig.direction === "asc" ? (
                      <LuArrowUp />
                    ) : (
                      <LuArrowDown />
                    )
                  ) : (
                    <LuArrowUpDown style={{ opacity: 0.3 }} />
                  )}
                </HStack>
              </Table.ColumnHeader>
              <Table.ColumnHeader
                cursor="pointer"
                onClick={() => {
                  setSortConfig({
                    key: "tipus",
                    direction: sortConfig.direction === "asc" ? "desc" : "asc",
                  });
                  setCurrentPage(1);
                }}
                userSelect="none"
              >
                <HStack gap={1}>
                  <Text>Tipus</Text>{" "}
                  {sortConfig.key === "tipus" ? (
                    sortConfig.direction === "asc" ? (
                      <LuArrowUp />
                    ) : (
                      <LuArrowDown />
                    )
                  ) : (
                    <LuArrowUpDown style={{ opacity: 0.3 }} />
                  )}
                </HStack>
              </Table.ColumnHeader>
              <Table.ColumnHeader textAlign="end">Accions</Table.ColumnHeader>
            </Table.Row>
          </Table.Header>

          <Table.Body
            key={`${sortConfig.key}-${sortConfig.direction}-${onlyActive}-${validatedPage}-${pageSize}`}
          >
            {currentGroups.flatMap(({ principal, familiars }) => [
              <SociRow
                key={principal.id || principal.dni || principal.email}
                soci={principal}
              />,
              ...familiars.map((familiar) => (
                <SociRow
                  key={familiar.id || familiar.dni || familiar.email}
                  soci={familiar}
                  nested
                />
              )),
            ])}
          </Table.Body>
        </Table.Root>
      </Box>

      {pageSize !== "Tots" && (
        <Flex mt={4} justify="space-between" align="center">
          <Text fontSize="xs" color="gray.600">
            Mostrant {currentSociCount} de {filteredAndSortedData.length}{" "}
            socis
          </Text>
          <HStack gap={2}>
            <Button
              size="xs"
              variant="outline"
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={validatedPage === 1}
            >
              <LuChevronLeft /> Anterior
            </Button>
            <Text fontSize="xs" fontWeight="bold">
              Pàgina {validatedPage} de {totalPages}
            </Text>
            <Button
              size="xs"
              variant="outline"
              onClick={() =>
                setCurrentPage((prev) => Math.min(prev + 1, totalPages))
              }
              disabled={validatedPage === totalPages}
            >
              Següent <LuChevronRight />
            </Button>
          </HStack>
        </Flex>
      )}
    </Box>
  );
}

function SociRow({ soci, nested = false }) {
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const handleDelete = async () => {
    setLoading(true);
    const res = await deleteSoci(soci.id || soci.dni);
    if (res.success) {
      window.location.reload();
    } else {
      alert("Error en esborrar: " + res.error);
      setLoading(false);
      setOpen(false);
    }
  };

  return (
    <Table.Row bg={nested ? "gray.50" : undefined}>
      <Table.Cell
        fontWeight={nested ? "normal" : "bold"}
        pl={nested ? 10 : 4}
        borderLeftWidth={nested ? "2px" : undefined}
        borderLeftColor={nested ? "argila" : undefined}
      >
        {soci.nom} {soci.cognom}
      </Table.Cell>
      <Table.Cell fontSize="xs" color="fg.muted">
        {soci.email}
      </Table.Cell>
      <Table.Cell>{soci.phone}</Table.Cell>
      <Table.Cell>{soci.alta}</Table.Cell>
      <Table.Cell>{soci.tipus}</Table.Cell>
      <Table.Cell textAlign="end">
        <HStack gap={2} justify="flex-end">
          <Link href={`/intranet/cpanel/socis/edita?id=${soci.id || soci.dni || ""}`}>
            <Button size="xs" variant="ghost">
              <LuFilePen />
              Editar
            </Button>
          </Link>

          <Dialog.Root
            open={open}
            onOpenChange={(e) => setOpen(e.open)}
            role="alertdialog"
          >
            <Dialog.Trigger asChild>
              <Button size="xs" variant="ghost" bg="red.700">
                <LuTrash2 /> Esborrar
              </Button>
            </Dialog.Trigger>

            <Dialog.Backdrop />

            <Portal>
              <Dialog.Positioner padding="4">
                <Dialog.Content>
                  <Dialog.Header>
                    <Dialog.Title>Confirmar eliminació</Dialog.Title>
                  </Dialog.Header>
                  <Dialog.Body>
                    <Text>
                      Estàs segur que vols esborrar a{" "}
                      <strong>
                        {soci.nom} {soci.cognom}
                      </strong>
                      ? Aquesta acció esborrarà el registre de la base de dades
                      definitivament.
                    </Text>
                  </Dialog.Body>
                  <Dialog.Footer>
                    <Dialog.ActionTrigger asChild>
                      <Button variant="outline" disabled={loading}>
                        Cancel·lar
                      </Button>
                    </Dialog.ActionTrigger>
                    <Button
                      bg="red.700"
                      loading={loading}
                      onClick={handleDelete}
                    >
                      Sí, esborrar
                    </Button>
                  </Dialog.Footer>
                  <Dialog.CloseTrigger />
                </Dialog.Content>
              </Dialog.Positioner>
            </Portal>
          </Dialog.Root>
        </HStack>
      </Table.Cell>
    </Table.Row>
  );
}
