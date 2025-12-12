import React, { useContext } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  FlatList,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFavorites } from "../FavoritesContext";
import { ThemeContext } from "../contexts/ThemeContext";
import { useNavigation } from "@react-navigation/native";

export default function FavoritesScreen() {
  const navigation = useNavigation();
  const { favorites, removeFavorite } = useFavorites();
  const { darkMode } = useContext(ThemeContext);

  const theme = {
    bg: darkMode ? "#0a0a0a" : "#fafafa",
    text: darkMode ? "#fff" : "#1a1a1a",
    subtext: darkMode ? "#bbb" : "#555",
    card: darkMode ? "#1f1f1f" : "#fff",
    border: darkMode ? "#333" : "#e5e5e7",
  };

  if (favorites.length === 0) {
    return (
      <View style={[styles.empty, { backgroundColor: theme.bg }]}>
        <Text style={{ color: theme.subtext, fontSize: 16 }}>
          No favorite items yet ❤️
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: theme.bg, borderBottomColor: theme.border },
        ]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons
            name={Platform.OS === "ios" ? "chevron-back" : "arrow-back"}
            size={26}
            color="#ff4b7d"
          />
        </TouchableOpacity>

        <Text style={[styles.headerTitle, { color: theme.text }]}>
          Favorites ❤️
        </Text>

        <View style={{ width: 30 }} />
      </View>

      {/* Grid */}
      <FlatList
        data={favorites}
        keyExtractor={(item) => item._id || item.id}
        numColumns={2}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100, paddingHorizontal: 10 }}
        renderItem={({ item }) => (
          <View
            style={[
              styles.card,
              {
                backgroundColor: theme.card,
                shadowColor: darkMode ? "#000" : "#ccc",
              },
            ]}
          >
            {/* ❌ REMOVE BUTTON (TOP RIGHT) */}
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => removeFavorite(item._id || item.id)}
            >
              <Ionicons name="close-circle" size={24} color="black" />
            </TouchableOpacity>

            {/* CLICK → GO TO LANDING PAGE */}
            <TouchableOpacity
              onPress={() =>
                navigation.navigate("landing", {
                  food: item,
                })
              }
            >
              <Image
                source={
                  item.image_url
                    ? { uri: item.image_url }
                    : require("../assets/images/1.jpg")
                }
                style={styles.cardImage}
                resizeMode="cover"
              />
            </TouchableOpacity>

            <Text style={[styles.cardTitle, { color: theme.text }]}>
              {item.prod_desc}
            </Text>

            <Text style={[styles.cardPrice, { color: "#ff4b7d" }]}>
              ₱{item.prod_unit_price}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: Platform.OS === "ios" ? 55 : 40,
    paddingBottom: 14,
    paddingHorizontal: 18,
    borderBottomWidth: 0.6,
  },

  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 22,
    fontWeight: "700",
  },

  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  card: {
    flex: 1,
    borderRadius: 14,
    margin: 8,
    padding: 10,
    alignItems: "center",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },

  /* Position the X button */
  closeBtn: {
    position: "absolute",
    top: 6,
    right: 6,
    zIndex: 10,
  },

  cardImage: {
    width: 130,
    height: 120,
    borderRadius: 10,
    marginBottom: 8,
    marginTop: 20,
  },

  cardTitle: {
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },

  cardPrice: {
    fontSize: 13,
    fontWeight: "bold",
    marginTop: 2,
  },
});
