"use client";
import { useEffect, useState } from "react";
import { getDataCollection } from "@/app/utils/utils";
import SocisTable from "@/components/intranet/SocisTable";
import { Box, Heading, Spinner, Center, Text } from "@chakra-ui/react";
import AddSocis from "@/components/intranet/AddSocis";
import Margin from "@/components/general/Margin";

export default function SocisPage() {
  const [socis, setSocis] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSocis = async () => {
      try {
        const data = await getDataCollection("socis_list");
        setSocis(data);
      } catch (error) {
        console.error("Error carregant socis:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchSocis();
  }, []);

  if (loading) {
    return (
      <Center h="200px">
        <Spinner color="argila" size="xl" />
      </Center>
    );
  }

  return (
    <Box>
      <Heading mb={6} size="lg" color="gray.700">Afegeix socis</Heading>
      <AddSocis />
      <Margin desktop="30px"/>
      <Heading mb={6} size="lg" color="gray.700">Llistat de socis</Heading>
      {socis.length === 0 ? (
        <Text>No hi ha socis registrats encara.</Text>
      ) : (
        <SocisTable data={socis} />
      )}
    </Box>
  );
}