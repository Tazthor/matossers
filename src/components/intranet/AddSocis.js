import { Accordion, Box, Button, Flex, Text } from "@chakra-ui/react";
import { LuPlus } from "react-icons/lu";
import { useEffect, useState } from "react";
import { getDataCollection, setCollection } from "@/app/utils/utils";

export default function AddSocis() {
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
        <Accordion.Root collapsible defaultValue={["b"]}>
          <Accordion.Item value="casteller" mb="15px">
            <Accordion.ItemTrigger>
              <Text color="argila" fontFamily="heading" fontSize="medium">
                Afegeix un soci que ja és casteller
              </Text>
              <Accordion.ItemIndicator />
            </Accordion.ItemTrigger>
            <Accordion.ItemContent>
              <Accordion.ItemBody>
                <AddSociCastellerRow />
              </Accordion.ItemBody>
            </Accordion.ItemContent>
          </Accordion.Item>
          <Accordion.Item value="no_casteller">
            <Accordion.ItemTrigger>
              <Text color="argila" fontFamily="heading" fontSize="medium">
                Afegeix un soci no casteller
              </Text>
              <Accordion.ItemIndicator />
            </Accordion.ItemTrigger>
            <Accordion.ItemContent>
              <Accordion.ItemBody>
                <AddSociNoCastellerRow />
              </Accordion.ItemBody>
            </Accordion.ItemContent>
          </Accordion.Item>
        </Accordion.Root>
      </Flex>
    </Box>
  );
}

function AddSociCastellerRow() {
  const [castellersList, setCastellersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCasteller, setSelectedCasteller] = useState("");
  const [modalitatSoci, setModalitatSoci] = useState("");
  const [familars, setFamilars] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadCastellersList = async () => {
    setLoading(true);

    try {
      const castellers = await getDataCollection("castellers");
      const list = castellers
        .map((casteller) => ({
          id: casteller.id,
          dni: casteller.dni || casteller.id,
          nom: casteller.nom || "",
          cognom: casteller.cognom || "",
          email: casteller.email || "",
          phone: casteller.phone || "",
          poblacio: casteller.poblacio || "",
          adreca: casteller.adreca || "",
          cp: casteller.cp || "",
          dataNaixement: casteller.dataNaixement || "",
          genere: casteller.genere || "",
          nomComplet: `${casteller.nom || ""} ${casteller.cognom || ""}`.trim(),
        }))
        .sort((a, b) => {
          const cognoms = a.cognom.localeCompare(b.cognom, "ca");
          return cognoms !== 0
            ? cognoms
            : a.nom.localeCompare(b.nom, "ca");
        });

      setCastellersList(list);
    } catch (error) {
      console.error("Error carregant els castellers:", error);
      setCastellersList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCastellersList();
  }, []);

  const afegeixFamiliar = () => {
    setFamilars((actuals) => [...actuals, ""]);
  };

  const modificaFamiliar = (index, dni) => {
    setFamilars((actuals) =>
      actuals.map((actual, actualIndex) =>
        actualIndex === index ? dni : actual,
      ),
    );
  };

  const eliminaFamiliar = (index) => {
    setFamilars((actuals) =>
      actuals.filter((_, actualIndex) => actualIndex !== index),
    );
  };

  const afegeixSoci = async () => {
    const principal = castellersList.find(
      (casteller) => casteller.dni === selectedCasteller,
    );

    if (!principal || !modalitatSoci) return;

    const familiarsSeleccionats = familars
      .filter((dni) => dni && dni !== selectedCasteller)
      .filter((dni, index, array) => array.indexOf(dni) === index);

    if (modalitatSoci === "familiar" && familiarsSeleccionats.length === 0) {
      alert("Afegeix almenys un familiar.");
      return;
    }

    setSaving(true);

    try {
      const alta = new Date().toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });

      const tipusPrincipal =
        modalitatSoci === "familiar" ? "familiar" : modalitatSoci;

      const principalData = {
        nom: principal.nom,
        cognom: principal.cognom,
        email: principal.email,
        phone: principal.phone,
        poblacio: principal.poblacio,
        adreca: principal.adreca,
        cp: principal.cp,
        dataNaixement: principal.dataNaixement,
        genere: principal.genere,
        dni: principal.dni,
        tipus: tipusPrincipal,
        actiu: true,
        alta,
      };

      await setCollection(principalData, "socis_list");

      for (const familiarDni of familiarsSeleccionats) {
        const familiar = castellersList.find(
          (casteller) => casteller.dni === familiarDni,
        );

        if (!familiar) continue;

        const familiarData = {
          nom: familiar.nom,
          cognom: familiar.cognom,
          email: familiar.email,
          phone: familiar.phone,
          poblacio: familiar.poblacio,
          adreca: familiar.adreca,
          cp: familiar.cp,
          dataNaixement: familiar.dataNaixement,
          genere: familiar.genere,
          dni: familiar.dni,
          tipus: "familiar",
          sociReferenciaId: principal.dni,
          actiu: true,
          alta,
        };

        await setCollection(familiarData, "socis_list");
      }

      window.location.reload();
    } catch (error) {
      console.error("Error afegint el soci:", error);
      alert("No s'ha pogut afegir el soci: " + error.message);
      setSaving(false);
    }
  };

  return (
    <Box w="100%">
      <Flex align="center" gap={4} wrap="wrap">
        <select
          value={selectedCasteller}
          onChange={(event) => {
            setSelectedCasteller(event.target.value);
            setFamilars([]);
          }}
          disabled={loading}
          style={{
            minWidth: "280px",
            fontSize: "14px",
            border: "1px solid #E2E8F0",
            borderRadius: "6px",
            padding: "8px",
          }}
        >
          <option value="">
            {loading ? "Carregant castellers..." : "Selecciona un casteller"}
          </option>
          {castellersList.map((casteller) => (
            <option key={casteller.id || casteller.dni} value={casteller.dni}>
              {casteller.nomComplet}
            </option>
          ))}
        </select>
        <select
          value={modalitatSoci}
          onChange={(event) => {
            setModalitatSoci(event.target.value);
            if (event.target.value !== "familiar") setFamilars([]);
          }}
          style={{
            minWidth: "280px",
            fontSize: "14px",
            border: "1px solid #E2E8F0",
            borderRadius: "6px",
            padding: "8px",
          }}
        >
          <option value="">Selecciona la modalitat de soci</option>
          <option value="adult">Adult</option>
          <option value="jubilat">Jubilat</option>
          <option value="juvenil">Juvenil</option>
          <option value="familiar">Familiar</option>
        </select>
        <Button
          size="sm"
          disabled={!selectedCasteller || !modalitatSoci || saving}
          loading={saving}
          onClick={afegeixSoci}
        >
          <LuPlus />
          Afegeix soci
        </Button>
      </Flex>

      {modalitatSoci === "familiar" && (
        <Box mt={4} pl={{ base: 0, md: 8 }}>
          <Text mb={2} fontWeight="medium" color="argila">
            Familiars
          </Text>
          {familars.map((familiarDni, index) => (
            <Flex key={index} align="center" gap={3} mb={2} wrap="wrap">
              <select
                value={familiarDni}
                onChange={(event) =>
                  modificaFamiliar(index, event.target.value)
                }
                disabled={loading}
                style={{
                  minWidth: "280px",
                  fontSize: "14px",
                  border: "1px solid #E2E8F0",
                  borderRadius: "6px",
                  padding: "8px",
                }}
              >
                <option value="">
                  {loading
                    ? "Carregant castellers..."
                    : "Selecciona un familiar"}
                </option>
                {castellersList
                  .filter(
                    (casteller) =>
                      casteller.dni !== selectedCasteller &&
                      (!familars.includes(casteller.dni) ||
                        casteller.dni === familiarDni),
                  )
                  .map((casteller) => (
                    <option
                      key={casteller.id || casteller.dni}
                      value={casteller.dni}
                    >
                      {casteller.nomComplet}
                    </option>
                  ))}
              </select>
              <Button
                size="sm"
                variant="outline"
                colorPalette="red"
                onClick={() => eliminaFamiliar(index)}
              >
                Elimina
              </Button>
            </Flex>
          ))}
          <Button size="sm" variant="outline" onClick={afegeixFamiliar}>
            <LuPlus />
            Afegeix familiar
          </Button>
        </Box>
      )}
    </Box>
  );
}

function AddSociNoCastellerRow() {
  return (
    <Flex
      align="center"
      gap={4}
      wrap="wrap"
    >
      <Text color="argila" fontFamily="heading" fontSize="medium">
        Afegeix un soci no casteller
      </Text>
    </Flex>
  );
}
