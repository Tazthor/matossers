"use client";

import { useState } from "react";
import {
  Box,
  Button,
  Field,
  Flex,
  Grid,
  Input,
  Text,
} from "@chakra-ui/react";
import { setCollection } from "@/app/utils/utils";

const initialFormData = {
  nom: "",
  cognom: "",
  dni: "",
  email: "",
  phone: "",
  adreca: "",
  poblacio: "",
  cp: "",
  dataNaixement: "",
  genere: "",
  tipus: "",
};

const initialFamiliarData = {
  nom: "",
  cognom: "",
  dni: "",
  email: "",
  phone: "",
  dataNaixement: "",
  genere: "",
};

const requiredFamiliarFields = [
  ["nom", "Nom"],
  ["cognom", "Cognoms"],
  ["dni", "DNI / NIE"],
  ["email", "Correu electrònic"],
  ["phone", "Telèfon"],
  ["dataNaixement", "Data de naixement"],
];

function formatDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function FormAddSocis() {
  const [formData, setFormData] = useState(initialFormData);
  const [familiars, setFamiliars] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    setError("");
  };

  const addFamiliar = () => {
    setFamiliars((previous) => [...previous, { ...initialFamiliarData }]);
  };

  const updateFamiliar = (index, field, value) => {
    setFamiliars((previous) =>
      previous.map((familiar, familiarIndex) =>
        familiarIndex === index
          ? { ...familiar, [field]: value }
          : familiar,
      ),
    );
    setError("");
  };

  const removeFamiliar = (index) => {
    setFamiliars((previous) =>
      previous.filter((_, familiarIndex) => familiarIndex !== index),
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (formData.tipus === "familiar") {
      const invalidFamiliar = familiars.find(
        (familiar) =>
          requiredFamiliarFields.some(([field]) => !familiar[field].trim()) ||
          !familiar.genere,
      );

      if (invalidFamiliar) {
        setError(
          "Completa les dades obligatòries de cada familiar.",
        );
        return;
      }

      const dnis = [
        formData.dni.trim().toUpperCase(),
        ...familiars.map((familiar) => familiar.dni.trim().toUpperCase()),
      ];
      if (new Set(dnis).size !== dnis.length) {
        setError("Cada soci ha de tenir un DNI / NIE diferent.");
        return;
      }
    }

    setSaving(true);
    setError("");

    const dataSoci = {
      nom: formData.nom.trim(),
      cognom: formData.cognom.trim(),
      dni: formData.dni.trim().toUpperCase(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      adreca: formData.adreca.trim(),
      poblacio: formData.poblacio.trim(),
      cp: formData.cp.trim(),
      dataNaixement: formatDate(formData.dataNaixement),
      genere: formData.genere,
      tipus: formData.tipus,
      actiu: true,
      alta: new Date().toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
    };

    try {
      await setCollection(dataSoci, "socis_list");

      if (formData.tipus === "familiar") {
        for (const familiar of familiars) {
          await setCollection(
            {
              nom: familiar.nom.trim(),
              cognom: familiar.cognom.trim(),
              dni: familiar.dni.trim().toUpperCase(),
              email: familiar.email.trim(),
              phone: familiar.phone.trim(),
              dataNaixement: formatDate(familiar.dataNaixement),
              genere: familiar.genere,
              tipus: "familiar",
              sociReferenciaId: dataSoci.dni,
              actiu: true,
              alta: dataSoci.alta,
            },
            "socis_list",
          );
        }
      }

      window.location.reload();
    } catch (saveError) {
      console.error("Error afegint el soci no casteller:", saveError);
      setError("No s'ha pogut guardar el soci. Torna-ho a provar.");
      setSaving(false);
    }
  };

  return (
    <Box w="100%">
      <form onSubmit={handleSubmit}>
        <Grid
          templateColumns={{ base: "1fr", md: "repeat(2, minmax(0, 1fr))" }}
          gap={4}
        >
          <Field.Root required>
            <Field.Label>Nom</Field.Label>
            <Input
              name="nom"
              value={formData.nom}
              onChange={handleChange}
              required
            />
          </Field.Root>

          <Field.Root required>
            <Field.Label>Cognoms</Field.Label>
            <Input
              name="cognom"
              value={formData.cognom}
              onChange={handleChange}
              required
            />
          </Field.Root>

          <Field.Root required>
            <Field.Label>DNI / NIE</Field.Label>
            <Input
              name="dni"
              value={formData.dni}
              onChange={handleChange}
              required
            />
          </Field.Root>

          <Field.Root required>
            <Field.Label>Data de naixement</Field.Label>
            <Input
              name="dataNaixement"
              type="date"
              value={formData.dataNaixement}
              onChange={handleChange}
              required
            />
          </Field.Root>

          <Field.Root required>
            <Field.Label>Gènere</Field.Label>
            <select
              name="genere"
              value={formData.genere}
              onChange={handleChange}
              required
              style={{
                width: "100%",
                border: "1px solid #E2E8F0",
                borderRadius: "6px",
                padding: "8px",
              }}
            >
              <option value="">Selecciona el gènere</option>
              <option value="dona">Dona</option>
              <option value="home">Home</option>
              <option value="altres">Altres</option>
            </select>
          </Field.Root>

          <Field.Root required>
            <Field.Label>Modalitat de soci</Field.Label>
            <select
              name="tipus"
              value={formData.tipus}
              onChange={(event) => {
                handleChange(event);
                if (event.target.value !== "familiar") setFamiliars([]);
              }}
              required
              style={{
                width: "100%",
                border: "1px solid #E2E8F0",
                borderRadius: "6px",
                padding: "8px",
              }}
            >
              <option value="">Selecciona la modalitat</option>
              <option value="adult">Adult</option>
              <option value="jubilat">Jubilat</option>
              <option value="juvenil">Juvenil</option>
              <option value="familiar">Familiar</option>
            </select>
          </Field.Root>

          <Field.Root required>
            <Field.Label>Correu electrònic</Field.Label>
            <Input
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </Field.Root>

          <Field.Root required>
            <Field.Label>Telèfon</Field.Label>
            <Input
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              required
            />
          </Field.Root>

          <Field.Root required>
            <Field.Label>Adreça</Field.Label>
            <Input
              name="adreca"
              value={formData.adreca}
              onChange={handleChange}
              required
            />
          </Field.Root>

          <Field.Root required>
            <Field.Label>Població</Field.Label>
            <Input
              name="poblacio"
              value={formData.poblacio}
              onChange={handleChange}
              required
            />
          </Field.Root>

          <Field.Root required>
            <Field.Label>Codi postal</Field.Label>
            <Input
              name="cp"
              value={formData.cp}
              onChange={handleChange}
              required
            />
          </Field.Root>

        </Grid>

        {formData.tipus === "familiar" && (
          <Box mt={6}>
            <Text mb={3} fontWeight="semibold" color="argila">
              Familiars del soci principal
            </Text>

            {familiars.map((familiar, index) => (
                <Box
                  key={index}
                  mb={4}
                  p={4}
                  borderWidth="1px"
                  borderRadius="md"
                  borderColor="border.subtle"
                >
                  <input
                    type="hidden"
                    name={`familiars.${index}.sociReferenciaId`}
                    value={formData.dni.trim().toUpperCase()}
                    readOnly
                  />
                  <Flex justify="space-between" align="center" mb={3}>
                    <Text fontWeight="medium">Familiar {index + 1}</Text>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      colorPalette="red"
                      onClick={() => removeFamiliar(index)}
                    >
                      Elimina
                    </Button>
                  </Flex>
                  <Grid
                    templateColumns={{
                      base: "1fr",
                      md: "repeat(2, minmax(0, 1fr))",
                    }}
                    gap={4}
                  >
                    {requiredFamiliarFields.map(([field, label]) => (
                      <Field.Root key={field} required>
                        <Field.Label>{label}</Field.Label>
                        <Input
                          name={`familiars.${index}.${field}`}
                          type={
                            field === "email"
                              ? "email"
                              : field === "phone"
                                ? "tel"
                                : field === "dataNaixement"
                                  ? "date"
                                  : "text"
                          }
                          value={familiar[field]}
                          onChange={(event) =>
                            updateFamiliar(index, field, event.target.value)
                          }
                          required
                        />
                      </Field.Root>
                    ))}
                    <Field.Root required>
                      <Field.Label>Gènere</Field.Label>
                      <select
                        name={`familiars.${index}.genere`}
                        value={familiar.genere}
                        onChange={(event) =>
                          updateFamiliar(index, "genere", event.target.value)
                        }
                        required
                        style={{
                          width: "100%",
                          border: "1px solid #E2E8F0",
                          borderRadius: "6px",
                          padding: "8px",
                        }}
                      >
                        <option value="">Selecciona el gènere</option>
                        <option value="dona">Dona</option>
                        <option value="home">Home</option>
                        <option value="altres">Altres</option>
                      </select>
                    </Field.Root>
                  </Grid>
                </Box>
              ))}

            <Button type="button" size="sm" variant="outline" onClick={addFamiliar}>
              Afegeix familiar
            </Button>
          </Box>
        )}

        {error && (
          <Text mt={4} color="red.600" role="alert">
            {error}
          </Text>
        )}

        <Button type="submit" mt={5} loading={saving}>
          Afegeix soci
        </Button>
      </form>
    </Box>
  );
}
