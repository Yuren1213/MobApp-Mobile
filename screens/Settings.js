import React, { useContext, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Switch,
  Modal,
  Dimensions,
  
} from "react-native";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeContext } from "../contexts/ThemeContext";

const APP_VERSION = "v1.0.0";

const blackTheme = {
  bg: "#000000",
  card: "rgba(30,30,30,0.9)",
  border: "rgba(255,255,255,0.2)",
  textPrimary: "#FFFFFF",
  textSecondary: "#AAAAAA",
  primary: "#007AFF",
};

const lightTheme = {
  bg: "#FFFFFF",
  card: "#FFFFFF",
  border: "#ddd",
  textPrimary: "#111111",
  textSecondary: "#555555",
  primary: "#007AFF",
};

export default function Settings() {
  const navigation = useNavigation();
  const { darkMode, toggleDarkMode } = useContext(ThemeContext);
  const theme = darkMode ? blackTheme : lightTheme;
  const insets = useSafeAreaInsets();
  const screenWidth = Dimensions.get("window").width;

  const [profileImage, setProfileImage] = useState(null);
  const [userInfo, setUserInfo] = useState({ name: "", email: "" });
  const [editing, setEditing] = useState(false);
  const [tempInfo, setTempInfo] = useState({ name: "", email: "" });
  const [showEditModal, setShowEditModal] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      const savedImage = await AsyncStorage.getItem("profileImage");
      const savedUser = await AsyncStorage.getItem("user");
      if (savedImage) setProfileImage(savedImage);
      if (savedUser) setUserInfo(JSON.parse(savedUser));
    };
    loadData();
  }, []);

  const saveProfile = async () => {
    setUserInfo(tempInfo);
    await AsyncStorage.setItem("user", JSON.stringify(tempInfo));
    setShowEditModal(false);
    Alert.alert("Profile Updated", "Your information has been saved.");
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission required", "We need access to your gallery.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.length) {
      const uri = result.assets[0].uri;
      setProfileImage(uri);
      await AsyncStorage.setItem("profileImage", uri);
      Alert.alert("Success", "Profile picture updated!");
    }
  };

  const handleLogout = async () => {
    await AsyncStorage.removeItem("user");
    Alert.alert("Logged Out", "You have been successfully logged out.");
    navigation.navigate("Login");
  };

  const handleResetData = async () => {
    Alert.alert(
      "Reset App Data",
      "Are you sure you want to clear all saved data?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Yes, Reset",
          onPress: async () => {
            await AsyncStorage.clear();
            Alert.alert("App Reset", "All local data has been cleared.");
            navigation.navigate("Login");
          },
        },
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: theme.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Header */}
      <View
        style={[
          styles.headerContainer,
          { backgroundColor: theme.bg, borderColor: theme.border },
        ]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.primary} />
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Settings</Text>
        </View>
        <View style={{ width: 34 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
        style={{ paddingHorizontal: 16 }}
      >
        {/* Profile (no card) */}
        <View style={{ alignItems: "center", marginVertical: 20 }}>
          <TouchableOpacity onPress={pickImage} style={{ marginBottom: 10 }}>
            {profileImage ? (
              <Image source={{ uri: profileImage }} style={styles.profileImage} />
            ) : (
              <Ionicons name="person-circle-outline" size={90} color="#888" />
            )}
          </TouchableOpacity>

          <Text style={[styles.profileName, { color: theme.textPrimary }]}>
            {userInfo.name || "My Profile"}
          </Text>
          <Text style={[styles.profileEmail, { color: theme.textSecondary }]}>
            {userInfo.email}
          </Text>

          <TouchableOpacity
            onPress={() => {
              setTempInfo(userInfo);
              setShowEditModal(true);
            }}
            style={styles.editButton}
          >
            <Ionicons name="pencil" size={18} color="#fff" />
            <Text style={styles.editButtonText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        {/* Dark Mode Option */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.optionRow}>
            <MaterialIcons name="dark-mode" size={22} color={theme.primary} />
            <Text style={[styles.optionText, { color: theme.textPrimary }]}>Dark Mode</Text>
            <Switch value={darkMode} onValueChange={toggleDarkMode} />
          </View>
        </View>

        {/* Terms & Help */}
        <TouchableOpacity
          style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={() => navigation.navigate("Terms")}
        >
          <View style={styles.optionRow}>
            <Ionicons name="document-text-outline" size={22} color={theme.primary} />
            <Text style={[styles.optionText, { color: theme.textPrimary }]}>Terms & Policies</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={() => navigation.navigate("Help")}
        >
          <View style={styles.optionRow}>
            <Ionicons name="help-circle-outline" size={22} color={theme.primary} />
            <Text style={[styles.optionText, { color: theme.textPrimary }]}>Help & Support</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={handleResetData}
        >
          <View style={styles.optionRow}>
            <Ionicons name="trash-outline" size={22} color="#FF3B30" />
            <Text style={[styles.optionText, { color: "#FF3B30" }]}>Reset App Data</Text>
          </View>
        </TouchableOpacity>

        <Text style={{ textAlign: "center", color: theme.textSecondary, marginTop: 20 }}>
          App Version: {APP_VERSION}
        </Text>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={22} color="#fff" />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal visible={showEditModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { width: screenWidth - 40, backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.textPrimary }]}>Edit Profile</Text>

            <TextInput
              style={[styles.input, { color: theme.textPrimary, borderColor: theme.border, height: 50, fontSize: 16, paddingHorizontal: 12 }]}
              placeholder="Name"
              placeholderTextColor={theme.textSecondary}
              value={tempInfo.name}
              onChangeText={(t) => setTempInfo({ ...tempInfo, name: t })}
            />
            <TextInput
              style={[styles.input, { color: theme.textPrimary, borderColor: theme.border, height: 50, fontSize: 16, paddingHorizontal: 12 }]}
              placeholder="Email"
              placeholderTextColor={theme.textSecondary}
              value={tempInfo.email}
              onChangeText={(t) => setTempInfo({ ...tempInfo, email: t })}
            />

            <View style={{ flexDirection: "row", marginTop: 15 }}>
              <TouchableOpacity style={[styles.saveButton, { flex: 1 }]} onPress={saveProfile}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.cancelButton, { flex: 1, marginLeft: 10 }]} onPress={() => setShowEditModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 50,
    paddingBottom: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 0.5,
  },
  backButton: { marginRight: 10 },
  headerTitle: { fontSize: 22, fontWeight: "700" },
  card: {
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 0.5,
  },
  profileImage: { width: 90, height: 90, borderRadius: 45 },
  profileName: { fontSize: 18, fontWeight: "700", textAlign: "center" },
  profileEmail: { fontSize: 14, textAlign: "center", opacity: 0.7 },
  editButton: {
    flexDirection: "row",
    justifyContent: "center",
    backgroundColor: "#007AFF",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginTop: 10,
    marginBottom: 30,
  },
  editButtonText: { color: "#fff", fontWeight: "700", marginLeft: 6 },
  input: {
    borderWidth: 0.5,
    borderRadius: 10,
    paddingVertical: 10,
    marginBottom: 10,
  },
  saveButton: {
    backgroundColor: "#007AFF",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  cancelButton: {
    borderWidth: 0.5,
    borderColor: "#007AFF",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  saveText: { color: "#fff", fontWeight: "700" },
  cancelText: { color: "#007AFF", fontWeight: "700" },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  optionText: { fontSize: 16, marginLeft: 12, fontWeight: "500" },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FF3B30",
    borderRadius: 12,
    paddingVertical: 14,
    marginVertical: 20,
  },
  logoutText: { color: "#fff", fontWeight: "700", marginLeft: 8 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    borderRadius: 14,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", marginBottom: 15, textAlign: "center" },
});
