import React, { useContext } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  SafeAreaView,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ThemeContext } from "../contexts/ThemeContext";

export default function TermsScreen({ navigation }) {
  const { darkMode } = useContext(ThemeContext);

  const theme = darkMode
    ? {
        bg: "#000000",
        card: "rgba(30,30,30,0.8)",
        border: "rgba(255,255,255,0.2)",
        textPrimary: "#FFFFFF",
        textSecondary: "#AAAAAA",
        accent: "#FF2D55",
      }
    : {
        bg: "#ffe6e6",
        card: "#FFFFFF",
        border: "#ddd",
        textPrimary: "#111111",
        textSecondary: "#333333",
        accent: "deeppink",
      };

  return (
    <SafeAreaView style={[styles.wrapper, { backgroundColor: theme.bg }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <Ionicons
          name="arrow-back"
          size={26}
          color={theme.accent}
          onPress={() => navigation.goBack()}
        />
        <Text style={[styles.headerTitle, { color: theme.accent }]}>
          Terms & Policies
        </Text>
      </View>

      {/* CONTENT */}
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 30 }}
      >
        <Text style={[styles.greeting, { color: theme.textPrimary }]}>
          Welcome to Cantina MNL!
        </Text>
        <Text style={[styles.subGreeting, { color: theme.textSecondary }]}>
          Please read our Terms and Policies carefully before continuing.
        </Text>

        {/* SECTIONS */}
        {sections.map((item, index) => (
          <View
            key={index}
            style={[
              styles.sectionBlock,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: theme.accent }]}>
              {item.title}
            </Text>
            <Text style={[styles.sectionText, { color: theme.textSecondary }]}>
              {item.content}
            </Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const sections = [
  { title: "1. Acceptance", content: "By using Cantina MNL, you agree to follow these policies. If you do not agree, please exit the app." },
  { title: "2. Eligibility", content: "Users must be 13 years or older. Users under 18 must have guardian permission." },
  { title: "3. Account & Guest Mode", content: "Guest mode allows browsing only. Orders, favorites, and cart syncing require login. Fake details may result in suspension." },
  { title: "4. Orders & Payments", content: "All prices are in PHP. Payments are final and non-refundable unless system error. Out of stock items cannot be ordered. Wrong orders due to user input are not our responsibility." },
  { title: "5. Cart", content: "Cart data is stored locally or online when logged in. Clearing storage may remove cart data." },
  { title: "6. Favorites", content: "Favorites allow saving items for quick access. Backend syncing is for logged-in users." },
  { title: "7. Prohibited Actions", content: "Fraud, hacking, stealing content, malware uploads, harassment, or illegal transactions are not allowed. We may remove content or ban users." },
  { title: "8. Privacy", content: "We collect only necessary account, cart, and order data. We DO NOT collect sensitive personal information like race, religion, medical or political data. We do NOT sell or share personal data externally." },
  { title: "9. Data Deletion", content: "You can delete your data by logging out or contacting support. Deleted data cannot be recovered. Some anonymous logs may remain for legal compliance." },
  { title: "10. Support", content: "For concerns, email us at cantinamnl.support@gmail.com" },
];

const styles = StyleSheet.create({
  wrapper: { flex: 1, paddingHorizontal: 15 },
  header: { flexDirection: "row", alignItems: "center", marginTop: 60, marginBottom: 20 },
  headerTitle: { fontSize: 20, fontWeight: "bold", marginLeft: 12 },
  greeting: { fontSize: 22, fontWeight: "bold", marginTop: 20, textAlign: "center" },
  subGreeting: { fontSize: 13, textAlign: "center", marginVertical: 10, marginBottom: 25 },
  sectionBlock: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 0.5,
    elevation: 4,
  },
  sectionTitle: { fontSize: 16, fontWeight: "bold", marginBottom: 6 },
  sectionText: { fontSize: 13, lineHeight: 19 },
});
