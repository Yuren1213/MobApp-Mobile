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
import { WebView } from "react-native-webview";
import { ENDPOINTS } from "../config";
import { ThemeContext } from "../contexts/ThemeContext";

const composedAddressForMove = (data) => {
  const parts = [
    data.address,
    data.blk ? `Blk ${data.blk}` : "",
    data.lot ? `Lot ${data.lot}` : "",
    data.barangay,
    data.city,
    data.province,
    data.zipcode,
  ].filter(Boolean).join(", ");
  return parts;
};

const Checkoutlist = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { darkMode } = useContext(ThemeContext);

  const getLast6Chars = (value) => value ? value.replace(/\s/g, "").slice(-6) : "";

  const { items = [], subtotal = 0, shippingFee: initialShippingFee = 0 } = route?.params || {};
  const [shippingFee, setShippingFee] = useState(initialShippingFee);
  const [total, setTotal] = useState(subtotal + initialShippingFee);
  const shippingTimeout = useRef(null);

  const [user, setUser] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [qrVisible, setQrVisible] = useState(false);
  const [deliveryOption, setDeliveryOption] = useState("DELIVERY");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [formData, setFormData] = useState({
    contactNumber: "",
    blk: "",
    lot: "",
    city: "",
    province: "",
    zipcode: "",
    barangay: "",
    address: "",
  });
  const [note, setNote] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [customerLocation, setCustomerLocation] = useState({ latitude: 14.728089, longitude: 121.142296 });
  const [mapLoading, setMapLoading] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const STORE_COORDS = { latitude: 14.728808277383203, longitude: 121.14048267183851 };

  const theme = {
    bg: darkMode ? "#121212" : "#f7f7f7",
    text: darkMode ? "#fff" : "#000",
    textSecondary: darkMode ? "#aaa" : "#333",
    card: darkMode ? "#1e1e1e" : "#fff",
    inputBg: darkMode ? "#2c2c2c" : "#fff",
    inputBorder: darkMode ? "#555" : "#ccc",
    btnPrimary: darkMode ? "#0a84ff" : "#007aff",
    btnDanger: "#ff3b30",
    modalBg: darkMode ? "#1e1e1e" : "#fff",
    placeOrderBtn: darkMode ? "#ff007f" : "#000",
    selectedOption: darkMode ? "#ff007f" : "#ffd6e8",
    border: darkMode ? "#444" : "#ccc",
  };

  const formatCurrency = (value) => {
    const num = Number(value);
    return isNaN(num) ? "0.00" : num.toFixed(2);
  };

  const ensureLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Location Permission Required", "Enable location services to use map/address features.");
        return false;
      }
      return true;
    } catch (err) {
      console.warn(err);
      Alert.alert("Error", "Could not request location permission.");
      return false;
    }
  };

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    (async () => {
      try {
        const storedUser = await AsyncStorage.getItem("user");
        if (storedUser) {
          const parsed = JSON.parse(storedUser);
          setUser(parsed);
          const userId = parsed.id || parsed._id || parsed.userId;
          if (!userId) return;

          const savedDelivery = await AsyncStorage.getItem(`deliveryInfo_${userId}`);
          if (savedDelivery) {
            const parsedDelivery = JSON.parse(savedDelivery);
            setFormData(parsedDelivery);
            const combined = composedAddressForMove(parsedDelivery);
            if (combined && combined.length > 5) movePinToAddress(combined);
          } else {
            setFormData({ ...formData, contactNumber: parsed.contactNumber || "" });
          }
          setNote(parsed.note || "");
        }
      } catch (error) {
        console.error(error);
      }
    })();
  }, []);

  useEffect(() => {
    if (deliveryOption === "PICKUP") {
      setShippingFee(0);
      setTotal(subtotal);
    } else setTotal(subtotal + shippingFee);
  }, [deliveryOption, subtotal, shippingFee]);

  const handleSaveChanges = async () => {
    try {
      const storedUser = await AsyncStorage.getItem("user");
      if (!storedUser) throw new Error("No user logged in");
      const parsedUser = JSON.parse(storedUser);
      const userId = parsedUser.id || parsedUser._id || parsedUser.userId;
      if (!userId) throw new Error("User ID missing");
      await AsyncStorage.setItem(`deliveryInfo_${userId}`, JSON.stringify(formData));
      setModalVisible(false);
      Alert.alert("Success", "Delivery info saved.");
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to save info.");
    }
  };

  const validateDeliveryFields = () => {
    const { contactNumber, blk, lot, city, province, zipcode, barangay } = formData;
    if (!contactNumber || !blk || !lot || !city || !province || !zipcode || !barangay) {
      Alert.alert("Missing Info", "Please fill out all delivery details.");
      return false;
    }
    return true;
  };

  const movePinToAddress = async (address) => {
    if (!address || address.length < 5) return;
    const ok = await ensureLocationPermission();
    if (!ok) return;
    try {
      setMapLoading(true);
      const geocode = await Location.geocodeAsync(address);
      if (geocode?.length > 0) setCustomerLocation({ latitude: geocode[0].latitude, longitude: geocode[0].longitude });
      else Alert.alert("Address not found", "Drag the pin manually or try a different address.");
    } catch (error) {
      console.error(error);
      Alert.alert("Address lookup failed", "Drag the pin manually.");
    } finally {
      setMapLoading(false);
    }
  };

  const reverseGeocodeAndFill = async (coords) => {
    const ok = await ensureLocationPermission();
    if (!ok) return;
    try {
      setMapLoading(true);
      const places = await Location.reverseGeocodeAsync(coords);
      const place = places?.[0];
      if (place) setFormData({
        ...formData,
        address: place.street || formData.address,
        barangay: place.subregion || place.subLocality || formData.barangay,
        city: place.city || place.region || formData.city,
        province: place.region || formData.province,
        zipcode: place.postalCode || formData.zipcode,
      });
    } catch (err) { console.warn(err); } finally { setMapLoading(false); }
  };

  const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
    const toRad = (v) => (v * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  useEffect(() => {
    if (deliveryOption !== "DELIVERY") return;
    if (shippingTimeout.current) clearTimeout(shippingTimeout.current);
    shippingTimeout.current = setTimeout(() => {
      const dist = calculateDistanceKm(STORE_COORDS.latitude, STORE_COORDS.longitude, customerLocation.latitude, customerLocation.longitude);
      setShippingFee(Math.round(dist * 50));
    }, 500);
    return () => clearTimeout(shippingTimeout.current);
  }, [customerLocation, deliveryOption]);

  const placeOrder = async () => {
    try {
      const storedUser = await AsyncStorage.getItem("user");
      if (!storedUser) throw new Error("You must be logged in");
      const userData = JSON.parse(storedUser);
      if (deliveryOption === "DELIVERY" && !validateDeliveryFields()) return;

      for (const item of items) {
        const stockRes = await fetch(`${ENDPOINTS.AUTH.replace("/auth", "/product/order")}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ProductId: item._id, Quantity: item.quantity }),
        });
        const stockData = await stockRes.json();
        if (!stockRes.ok || !stockData.success) {
          Alert.alert("Error", `Failed to update stock for ${item.title || item.prod_desc}: ${stockData.message}`);
          return;
        }
      }

      const orderData = {
        UserId: userData.id || userData._id || userData.userId,
        Name: userData.Name || userData.name,
        Email: userData.Email || userData.email,
        Items: items.map(i => ({ ProductId: i._id, Title: i.title || i.prod_desc, Price: i.price || i.prod_unit_price, Quantity: i.quantity })),
        Subtotal: subtotal,
        ShippingFee: shippingFee,
        Total: total,
        DeliveryOption: deliveryOption,
        PaymentMethod: paymentMethod,
        Barangay: formData.barangay,
        City: formData.city,
        Province: formData.province,
        Blk: formData.blk,
        Lot: formData.lot,
        Zipcode: formData.zipcode,
        ContactNumber: formData.contactNumber,
        Note: note,
        Status: "PENDING",
        PaymentReference: paymentMethod === "ONLINE" ? getLast6Chars(paymentReference) : undefined,
      };

      const res = await fetch(`${ENDPOINTS.AUTH.replace("/auth", "/orders")}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(orderData),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        Alert.alert("Success", "Order placed successfully!");
        const currentCart = JSON.parse(await AsyncStorage.getItem("cart")) || [];
        const updatedCart = currentCart.filter(c => !items.some(i => i._id === c._id));
        await AsyncStorage.setItem("cart", JSON.stringify(updatedCart));
        navigation.navigate("Home");
      } else Alert.alert("Error", data.message || "Failed to place order");
    } catch (err) { console.error(err); Alert.alert("Error", err.message || "Something went wrong"); }
  };

  const getSafeImage = (item) => item.image || item.image_url ? { uri: item.image || item.image_url } : require("../assets/images/1.jpg");

  const useCurrentLocation = async () => {
    const ok = await ensureLocationPermission();
    if (!ok) return;
    try {
      setMapLoading(true);
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
      const coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      setCustomerLocation(coords);
      await reverseGeocodeAndFill(coords);
    } catch (err) { console.error(err); Alert.alert("Error", "Could not get current location."); }
    finally { setMapLoading(false); }
  };

  const isPlaceOrderDisabled = paymentMethod === "ONLINE" && paymentReference.length !== 6;

  const mapHTML = `
  <!DOCTYPE html>
  <html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="stylesheet" href="https://unpkg.com/leaflet/dist/leaflet.css" />
    <style>html, body, #map { height: 100%; margin: 0; }</style>
  </head>
  <body>
    <div id="map"></div>
    <script src="https://unpkg.com/leaflet/dist/leaflet.js"></script>
    <script>
      var map = L.map('map').setView([${customerLocation.latitude}, ${customerLocation.longitude}], 15);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
      var storeMarker = L.marker([${STORE_COORDS.latitude}, ${STORE_COORDS.longitude}], {title:'Store'}).addTo(map);
      var customerMarker = L.marker([${customerLocation.latitude}, ${customerLocation.longitude}], {draggable:true}).addTo(map);
      customerMarker.on('dragend', function(e){
        var latlng = e.target.getLatLng();
        window.ReactNativeWebView.postMessage(JSON.stringify({latitude: latlng.lat, longitude: latlng.lng}));
      });
    </script>
  </body>
  </html>
  `;

  const deliveryFields = [
    { key: "contactNumber", label: "Contact Number" },
    { key: "blk", label: "Block" },
    { key: "lot", label: "Lot" },
    { key: "barangay", label: "Barangay" },
    { key: "city", label: "City" },
    { key: "province", label: "Province" },
    { key: "zipcode", label: "Zipcode" },
    { key: "address", label: "Street Address" },
  ];

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bg }]}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.header, { color: theme.text }]}>Checkout</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
        {/* DELIVERY INFO */}
        {deliveryOption === "DELIVERY" && user && (
          <View style={[styles.contactBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.contactLabel, { color: theme.text }]}>{user.name || user.Name}</Text>
            <Text style={{ color: theme.textSecondary }}>{formData.contactNumber}</Text>
            <Text style={{ color: theme.textSecondary }}>{formData.blk} {formData.lot}, {formData.city}, {formData.province}, {formData.zipcode}</Text>
            <TouchableOpacity onPress={() => setModalVisible(true)} style={styles.editIcon}>
              <Ionicons name="create-outline" size={20} color={theme.text} />
            </TouchableOpacity>
          </View>
        )}

        {/* MAP */}
        {deliveryOption === "DELIVERY" && (
          <View style={{ margin: 10, height: 300 }}>
            <WebView
              originWhitelist={['*']}
              source={{ html: mapHTML }}
              onMessage={(event) => {
                try {
                  const coords = JSON.parse(event.nativeEvent.data);
                  setCustomerLocation(coords);
                  reverseGeocodeAndFill(coords);
                } catch (e) { console.warn(e); }
              }}
            />
            <View style={styles.mapBtnRow}>
              <TouchableOpacity onPress={useCurrentLocation} style={[styles.mapBtn, { backgroundColor: theme.btnPrimary }]}>
                <Text style={styles.mapBtnText}>Use Current Location</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => movePinToAddress(composedAddressForMove(formData))} style={[styles.mapBtn, { backgroundColor: theme.btnPrimary }]}>
                <Text style={styles.mapBtnText}>Locate Address on Map</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ITEMS */}
        {items.map((item, idx) => (
          <View key={idx} style={[styles.itemRow, { backgroundColor: theme.card }]}>
            <Image source={getSafeImage(item)} style={styles.itemImg} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: theme.text }}>{item.title || item.prod_desc || item.bento_desc}</Text>
              <Text style={{ color: theme.textSecondary }}>Qty: {item.quantity}</Text>
              <Text style={{ color: theme.text }}>₱{formatCurrency(item.price || item.prod_unit_price || item.bento_price)}</Text>
            </View>
          </View>
        ))}

        {/* SUMMARY */}
        <View style={[styles.summaryBox, { backgroundColor: theme.card }]}>
          <Text style={{ color: theme.text }}>Subtotal: ₱{formatCurrency(subtotal)}</Text>
          <Text style={{ color: theme.text }}>Shipping: ₱{formatCurrency(shippingFee)}</Text>
          <Text style={{ color: theme.text, fontWeight: "bold" }}>Total: ₱{formatCurrency(total)}</Text>
        </View>

        {/* Notes */}
        <View style={[styles.notesBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.optionTitle, { color: theme.text }]}>Notes:</Text>
          <TextInput
            style={[styles.noteInput, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.inputBorder }]}
            placeholder="Add notes for your order (optional)"
            placeholderTextColor={theme.textSecondary}
            value={note}
            onChangeText={setNote}
            multiline
          />
        </View>

        {/* OPTIONS */}
        <View style={{ margin: 10 }}>
          <Text style={{ color: theme.text, marginBottom: 5 }}>Delivery Option</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {["DELIVERY", "PICKUP"].map(opt => (
              <TouchableOpacity key={opt} onPress={() => setDeliveryOption(opt)} style={[styles.optionBtn, { backgroundColor: deliveryOption === opt ? theme.selectedOption : theme.inputBg }]}>
                <Text>{opt}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={{ color: theme.text, marginVertical: 5 }}>Payment Method</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {["CASH", "ONLINE"].map(opt => (
              <TouchableOpacity key={opt} onPress={() => { setPaymentMethod(opt); if (opt === "ONLINE") setQrVisible(true); }} style={[styles.optionBtn, { backgroundColor: paymentMethod === opt ? theme.selectedOption : theme.inputBg }]}>
                <Text>{opt}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity onPress={placeOrder} disabled={isPlaceOrderDisabled} style={[styles.placeOrderBtn, { backgroundColor: isPlaceOrderDisabled ? "#999" : theme.placeOrderBtn }]}>
          <Text style={{ color: "#fff", fontWeight: "bold" }}>Place Order</Text>
        </TouchableOpacity>

        {/* QR MODAL */}
        <Modal visible={qrVisible} transparent animationType="fade">
          <View style={styles.qrModalCenter}>
            <View style={styles.qrBox}>
              <Text style={{ fontWeight: "bold", fontSize: 18, marginBottom: 6 }}>Scan to Pay</Text>
              <Text style={{ fontSize: 12, textAlign: "center", marginBottom: 8 }}>After paying via GCash, enter the <Text style={{ fontWeight: "bold" }}>LAST 6 CHARACTERS</Text> of the reference number shown in your transaction.</Text>
              <Image source={require("../assets/images/G-cash.jpg")} style={{ width: 220, height: 220 }} resizeMode="contain" />
              <TextInput
                placeholder="Enter LAST 6 DIGITS"
                value={paymentReference}
                onChangeText={(text) => { const digitsOnly = text.replace(/[^0-9]/g, ""); if (digitsOnly.length <= 6) setPaymentReference(digitsOnly); }}
                keyboardType="number-pad"
                maxLength={6}
                style={[styles.input, { width: "100%", marginTop: 10 }]}
              />
              <Text style={{ fontSize: 12, marginTop: 4 }}>Last 6 detected: <Text style={{ fontWeight: "bold" }}>{getLast6Chars(paymentReference)}</Text></Text>
              <TouchableOpacity onPress={() => setQrVisible(false)} style={styles.qrCloseBtn}>
                <Text style={{ color: "#fff" }}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* EDIT DELIVERY MODAL */}
        <Modal visible={modalVisible} animationType="slide" transparent={true}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={[styles.modalContainer, { backgroundColor: theme.modalBg }]}>
            <ScrollView>
              <Text style={{ fontWeight: "bold", fontSize: 18, color: theme.text }}>Edit Delivery Info</Text>
              {deliveryFields.map(({ key, label }) => (
                <TextInput
                  key={key}
                  placeholder={label}
                  placeholderTextColor={darkMode ? "#999" : "#666"}
                  value={formData[key]}
                  onChangeText={(text) => setFormData(prev => ({ ...prev, [key]: text }))}
                  style={[styles.input, { backgroundColor: theme.inputBg, color: theme.text, borderColor: theme.inputBorder }]}
                />
              ))}
              <TouchableOpacity onPress={handleSaveChanges} style={[styles.saveBtn, { backgroundColor: theme.btnPrimary }]}>
                <Text style={{ color: "#fff" }}>Save</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={[styles.saveBtn, { backgroundColor: theme.btnDanger }]}>
                <Text style={{ color: "#fff" }}>Cancel</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
};

export default Checkoutlist;

// Styles remain same as your code
const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { flexDirection: "row", alignItems: "center", padding: 10 },
  backButton: { padding: 5 },
  header: { fontSize: 20, marginLeft: 10, fontWeight: "bold" },
  contactBox: { padding: 10, borderWidth: 1, borderRadius: 8, margin: 10, position: "relative" },
  contactLabel: { fontSize: 16, fontWeight: "bold" },
  editIcon: { position: "absolute", top: 10, right: 10 },
  itemRow: { flexDirection: "row", padding: 10, marginVertical: 5, borderRadius: 8 },
  itemImg: { width: 60, height: 60, borderRadius: 5 },
  summaryBox: { padding: 10, borderRadius: 8, margin: 10 },
  optionBtn: { padding: 10, borderRadius: 5, borderWidth: 1, borderColor: "#ccc" },
  placeOrderBtn: { padding: 15, margin: 10, borderRadius: 8, alignItems: "center" },
  modalContainer: { flex: 1, padding: 20 },
  notesBox: { padding: 10, borderWidth: 1, borderRadius: 8, margin: 10 },
  input: { padding: 10, borderWidth: 1, borderRadius: 6, marginVertical: 5 },
  saveBtn: { padding: 12, borderRadius: 8, alignItems: "center", marginVertical: 5 },
  qrModalCenter: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center" },
  qrBox: { width: 280, padding: 20, backgroundColor: "#fff", borderRadius: 12, alignItems: "center" },
  qrCloseBtn: { marginTop: 15, backgroundColor: "#000", padding: 10, borderRadius: 6, width: "60%", alignItems: "center" },
  mapBtnRow: { flexDirection: "row", alignItems: "center", marginTop: 8, gap: 10 },
  mapBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 6 },
  mapBtnText: { color: "#fff", fontSize: 13 },
});
