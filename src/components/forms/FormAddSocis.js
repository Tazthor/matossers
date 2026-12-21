"use client";

import { useState } from "react";
import {
  Box,
  Button,
  Field,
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
  tutor: "",
  tipus: "",
};

function formatDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function isUnderage(dateString) {
  if (!dateString) return false;

  const [year, month, day] = dateString.split("-").map(Number);
  const birthDate = new Date(year, month - 1, day);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }

  return age < 18;
}

export default function FormAddSocis() {
  const [formData, setFormData] = useState(initialFormData);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const underage = isUnderage(formData.dataNaixement);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (underage && !formData.tutor.trim()) {
      setError("Cal indicar el nom del pare, mare o tutor legal si és menor.");
      return;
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
      tutor: formData.tutor.trim(),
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
              onChange={handleChange}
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

          {underage && (
            <Field.Root required>
              <Field.Label>Nom del pare, mare o tutor legal</Field.Label>
              <Input
                name="tutor"
                value={formData.tutor}
                onChange={handleChange}
                required
              />
            </Field.Root>
          )}
        </Grid>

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
