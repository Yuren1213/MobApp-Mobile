import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, useRoute } from "@react-navigation/native";
import * as Location from "expo-location";
import { useContext, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ENDPOINTS } from "../config";
import { ThemeContext } from "../contexts/ThemeContext";

// helper to build composed address string
const composedAddressForMove = (data) => {
  const parts = [
    data.address,
    data.blk ? `Blk ${data.blk}` : "",
    data.lot ? `Lot ${data.lot}` : "",
    data.barangay,
    data.city,

  ]
    .filter(Boolean)
    .join(", ");
  return parts;
};

const Checkoutlist = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { darkMode } = useContext(ThemeContext);

  const { items = [], subtotal = 0, shippingFee: initialShippingFee = 0 } = route?.params || {};
  const [shippingFee, setShippingFee] = useState(initialShippingFee);
  const [total, setTotal] = useState(subtotal + initialShippingFee);

  const [user, setUser] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [deliveryOption, setDeliveryOption] = useState("DELIVERY");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [formData, setFormData] = useState({
    contactNumber: "",
    blk: "",
    lot: "",
    city: "",
    
    barangay: "",

  });
  const [note, setNote] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [customerLocation, setCustomerLocation] = useState(null);
  const [loadingDistance, setLoadingDistance] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  const STORE_COORDS = { latitude: 14.728808277383203, longitude: 121.14048267183851 };

  const theme = {
    bg: darkMode ? "#121212" : "#f7f7f7",
    text: darkMode ? "#ffffff" : "#000000",
    textSecondary: darkMode ? "#aaaaaa" : "#333333",
    card: darkMode ? "#1e1e1e" : "#ffffff",
    inputBg: darkMode ? "#2c2c2c" : "#ffffff",
    inputBorder: darkMode ? "#555555" : "#cccccc",
    btnPrimary: darkMode ? "#0a84ff" : "#007aff",
    btnDanger: "#ff3b30",
    modalBg: darkMode ? "#1e1e1e" : "#ffffff",
    placeOrderBtn: darkMode ? "#ff007f" : "#000000",
    selectedOption: darkMode ? "#ff007f" : "#ffd6e8",
    border: darkMode ? "#444" : "#ccc",
  };

  const formatCurrency = (value) => Number(value).toFixed(2);

  const ensureLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Location Permission Required",
          "Please enable location services (while using the app) to calculate distance."
        );
        return false;
      }
      return true;
    } catch {
      Alert.alert("Error", "Could not request location permission.");
      return false;
    }
  };

  // Load user and delivery info
  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();

    (async () => {
      const storedUser = await AsyncStorage.getItem("user");
      if (!storedUser) return;

      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);

      const userId = parsedUser.id || parsedUser._id || parsedUser.userId;
      if (!userId) return;

      const savedDelivery = await AsyncStorage.getItem(`deliveryInfo_${userId}`);
      if (savedDelivery) {
        const parsedDelivery = JSON.parse(savedDelivery);
        setFormData(parsedDelivery);

        const combined = composedAddressForMove(parsedDelivery);
        if (combined.length > 5) {
          await calculateDistanceFromAddress(combined);
        }
      } else {
        setFormData({
          contactNumber: parsedUser.contactNumber || "",
          blk: "",
          lot: "",
          city: "",


          barangay: "",

        });
      }
      setNote(parsedUser.note || "");
    })();
  }, []);

  useEffect(() => {
    if (deliveryOption === "PICKUP") {
      setShippingFee(0);
      setTotal(subtotal);
    } else {
      setTotal(subtotal + shippingFee);
    }
  }, [deliveryOption, subtotal, shippingFee]);

  // --- FIXED handleFormChange: no live distance calculation ---
  const handleFormChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // distance calculation only happens on save
  };

  const handleSaveChanges = async () => {
    try {
      const storedUser = await AsyncStorage.getItem("user");
      if (!storedUser) return;
      const parsedUser = JSON.parse(storedUser);
      const userId = parsedUser.id || parsedUser._id || parsedUser.userId;
      if (!userId) return;

      await AsyncStorage.setItem(`deliveryInfo_${userId}`, JSON.stringify(formData));

      const fullAddress = composedAddressForMove(formData);
      if (fullAddress.length > 5 && deliveryOption === "DELIVERY") {
        await calculateDistanceFromAddress(fullAddress);
      }

      setModalVisible(false);
      Alert.alert("Success", "Delivery info saved and location updated.");
    } catch (err) {
      Alert.alert("Error", "Failed to save info or calculate shipping.");
      console.error(err);
    }
  };

  const validateDeliveryFields = () => {
    const { contactNumber, blk, lot, city, barangay } = formData;
    if (!contactNumber || !blk || !lot || !city || !barangay) {
      Alert.alert("Missing Info", "Please fill out all delivery details.");
      return false;
    }
    return true;
  };

  const calculateDistanceFromAddress = async (address) => {
    if (!address || address.length < 5) return;
    const ok = await ensureLocationPermission();
    if (!ok) return;

    try {
      setLoadingDistance(true);
      const geocode = await Location.geocodeAsync(address);
      if (geocode.length > 0) {
        const { latitude, longitude } = geocode[0];
        setCustomerLocation({ latitude, longitude });
        const distanceKm = calculateDistanceKm(STORE_COORDS.latitude, STORE_COORDS.longitude, latitude, longitude);
        const fee = Math.round(distanceKm * 50);
        setShippingFee(fee);
      }
    } catch {
      Alert.alert("Error", "Cannot calculate distance.");
    } finally {
      setLoadingDistance(false);
    }
  };

  const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
    const toRad = (v) => (v * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };


  const placeOrder = async () => {
    try {
      const storedUser = await AsyncStorage.getItem("user");
      if (!storedUser) throw new Error("Login required");

      const userData = JSON.parse(storedUser);

      if (deliveryOption === "DELIVERY" && !validateDeliveryFields()) return;

      const orderData = {
        UserId: userData.id || userData._id || userData.userId,
        Name: userData.Name || userData.name,
        Email: userData.Email || userData.email,
        Items: items.map((i) => ({
          ProductId: i._id,
          Title: i.title || i.prod_desc || i.bento_desc,
          Price: i.price || i.prod_unit_price || i.bento_price,
          Quantity: i.quantity,
        })),
        Subtotal: subtotal,
        ShippingFee: shippingFee,
        Total: total,
        DeliveryOption: deliveryOption,
        PaymentMethod: paymentMethod,
        ...formData,
        Note: note || "",
        Status: "PENDING",
        PaymentReference: paymentReference || undefined,
      };

      const res = await fetch(`${ENDPOINTS.AUTH.replace("/auth", "/orders")}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderData),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        Alert.alert("Success", "Order placed!");
        const currentCart = JSON.parse(await AsyncStorage.getItem("cart")) || [];
        const updatedCart = currentCart.filter(
          (cartItem) => !items.some((orderedItem) => orderedItem._id === cartItem._id)
        );
        await AsyncStorage.setItem("cart", JSON.stringify(updatedCart));
        navigation.navigate("Home");
      } else {
        Alert.alert("Error", data.message || "Failed to place order");
      }
    } catch (err) {
      Alert.alert("Error", err.message || "Something went wrong");
    }
  };

  const getSafeImage = (item) =>
    item.image || item.image_url ? { uri: item.image || item.image_url } : require("../assets/images/1.jpg");

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.navigate("Cart")} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.header, { color: theme.text }]}>Checkout</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
        {/* Short Delivery Info */}
        {deliveryOption === "DELIVERY" && user && (
          <View style={[styles.contactBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.contactLabel, { color: theme.text }]}>{user.name || user.Name}</Text>
            <Text style={{ color: theme.textSecondary }}>Contact: {formData.contactNumber}</Text>
            <Text style={{ color: theme.textSecondary }}>
              Barangay: {formData.barangay}, Blk {formData.blk}, Lot {formData.lot}, {formData.city}
            </Text>
            <TouchableOpacity onPress={() => setModalVisible(true)} style={styles.editIcon}>
              <Ionicons name="create-outline" size={20} color={theme.text} />
            </TouchableOpacity>
          </View>
        )}

        {deliveryOption === "DELIVERY" && loadingDistance && (
          <Text style={{ margin: 10, color: theme.textSecondary }}>Calculating distance & shipping...</Text>
        )}

        {/* Items */}
        <Animated.View style={{ opacity: fadeAnim }}>
          {items.map((item, idx) => (
            <View key={idx} style={[styles.itemBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Image source={getSafeImage(item)} style={styles.itemImage} resizeMode="cover" />
              <View style={styles.itemInfo}>
                <Text style={[styles.itemTitle, { color: theme.text }]}>{item.prod_desc || item.title}</Text>
                <Text style={{ color: theme.textSecondary }}>₱{item.prod_unit_price || item.price || 0}</Text>
                <Text style={{ color: theme.textSecondary }}>Qty: {item.quantity || 1}</Text>
              </View>
            </View>
          ))}
        </Animated.View>

        {/* Summary */}
        <View style={[styles.summaryBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={{ color: theme.text }}>Subtotal: ₱{formatCurrency(subtotal)}</Text>
          <Text style={{ color: theme.text }}>Shipping: ₱{formatCurrency(shippingFee)}</Text>
          <Text style={{ fontWeight: "bold", color: theme.text }}>Total: ₱{formatCurrency(total)}</Text>
        </View>

        {/* Notes */}
        <View style={[styles.notesBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.optionTitle, { color: theme.text }]}>Notes:</Text>
          <TextInput
            style={[styles.noteInput, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.inputBorder }]}
            placeholder="Add notes (optional)"
            placeholderTextColor={theme.textSecondary}
            value={note}
            onChangeText={setNote}
            multiline
          />
        </View>

        {/* Delivery Option */}
        <View style={[styles.options, { marginHorizontal: 10 }]}>
          {["DELIVERY", "PICKUP"].map((opt) => (
            <TouchableOpacity
              key={opt}
              style={[
                styles.option,
                { backgroundColor: deliveryOption === opt ? theme.selectedOption : theme.card, borderColor: theme.border },
              ]}
              onPress={() => setDeliveryOption(opt)}
            >
              <Text style={{ color: theme.text }}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Payment Option */}
        <View style={[styles.options, { marginHorizontal: 10 }]}>
          {["CASH", "ONLINE"].map((opt) => (
            <TouchableOpacity
              key={opt}
              style={[
                styles.option,
                { backgroundColor: paymentMethod === opt ? theme.selectedOption : theme.card, borderColor: theme.border },
              ]}
              onPress={() => setPaymentMethod(opt)}
            >
              <Text style={{ color: theme.text }}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Payment Reference */}
        {paymentMethod === "ONLINE" && (
          <TextInput
            style={[styles.noteInput, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.inputBorder, marginHorizontal: 10 }]}
            placeholder="Enter payment reference"
            placeholderTextColor={theme.textSecondary}
            value={paymentReference}
            onChangeText={setPaymentReference}
          />
        )}

        {/* Place Order */}
        <TouchableOpacity
          style={[styles.placeOrderBtn, { backgroundColor: theme.placeOrderBtn, margin: 10 }]}
          disabled={paymentMethod === "ONLINE" && (!paymentReference || paymentReference.trim().length < 3)}
          onPress={placeOrder}
        >
          <Text style={{ color: "#fff", fontWeight: "bold" }}>Place Order</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Delivery Info Modal */}
      <Modal transparent visible={modalVisible} animationType="fade">
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { backgroundColor: theme.modalBg }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Edit Delivery Info</Text>
            {["contactNumber","blk","lot","barangay","city"].map((field) => (
              <TextInput
                key={field}
                style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.inputBorder }]}
                placeholder={field}
                placeholderTextColor={theme.textSecondary}
                value={formData[field]}
                onChangeText={(text) => handleFormChange(field, text)}
              />
            ))}
            <View style={{ flexDirection: "row", marginTop: 10 }}>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.btnPrimary }]} onPress={handleSaveChanges}>
                <Text style={{ color: "#fff" }}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.btnDanger }]} onPress={() => setModalVisible(false)}>
                <Text style={{ color: "#fff" }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { flexDirection: "row", alignItems: "center", padding: 10 },
  backButton: { marginRight: 10 },
  header: { fontSize: 20, fontWeight: "bold" },
  contactBox: { borderWidth: 1, borderRadius: 8, padding: 10, margin: 10, position: "relative" },
  contactLabel: { fontWeight: "bold", fontSize: 16 },
  editIcon: { position: "absolute", top: 10, right: 10 },
  itemBox: { flexDirection: "row", padding: 10, borderWidth: 1, borderRadius: 8, margin: 10 },
  itemImage: { width: 60, height: 60, borderRadius: 8, marginRight: 10 },
  itemInfo: { flex: 1, justifyContent: "center" },
  itemTitle: { fontWeight: "bold", fontSize: 14 },
  summaryBox: { padding: 10, borderWidth: 1, borderRadius: 8, margin: 10 },
  notesBox: { padding: 10, borderWidth: 1, borderRadius: 8, margin: 10 },
  optionTitle: { fontWeight: "bold", marginBottom: 5 },
  noteInput: { height: 60, borderWidth: 1, borderRadius: 8, padding: 8 },
  options: { flexDirection: "row", marginBottom: 10 },
  option: { padding: 10, borderWidth: 1, borderRadius: 8, marginRight: 10 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center" },
  modalContainer: { width: "90%", borderRadius: 10, padding: 10 },
  modalTitle: { fontWeight: "bold", fontSize: 18, marginBottom: 10 },
  input: { height: 40, borderWidth: 1, borderRadius: 8, marginBottom: 8, paddingHorizontal: 8 },
  modalBtn: { padding: 10, borderRadius: 8, alignItems: "center", flex: 1, marginHorizontal: 5 },
  placeOrderBtn: { padding: 16, alignItems: "center", borderRadius: 8 },
});

export default Checkoutlist;
