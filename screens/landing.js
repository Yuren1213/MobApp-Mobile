import React, { useState, useCallback, useContext, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
  Modal,
  Animated,
  Dimensions,
} from "react-native";
import { useNavigation, useRoute, useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { API_URL } from "../config";
import { PinchGestureHandler, State } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemeContext } from "../contexts/ThemeContext";

const { width, height } = Dimensions.get("window");

const Landing = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { food: routeFood } = route.params || {};
  const insets = useSafeAreaInsets();
  const { darkMode } = useContext(ThemeContext);

  const theme = darkMode
    ? {
        bg: "#000",
        textPrimary: "#fff",
        textSecondary: "#aaa",
        border: "#444",
        card: "#111",
        buttonBg: "#fff",
        buttonText: "#000",
      }
    : {
        bg: "#fff",
        textPrimary: "#000",
        textSecondary: "#555",
        border: "#ccc",
        card: "#f5f5f5",
        buttonBg: "#000",
        buttonText: "#fff",
      };

  const defaultFood = {
    _id: "690870d26516a34c956a9d72",
    prod_desc: "Bento",
    prod_unit_price: 123,
    prod_qty: 5,
    prod_desc_extra: "Extra info",
    product_image: { uri: "https://via.placeholder.com/300" },
  };

  const food = routeFood || defaultFood;

  const [quantity, setQuantity] = useState(1);
  const [cartCount, setCartCount] = useState(0);
  const [cartItems, setCartItems] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);

  const scale = useRef(new Animated.Value(1)).current;
  const lastScale = useRef(1);

  const onPinchEvent = Animated.event([{ nativeEvent: { scale } }], { useNativeDriver: false });

  const onPinchStateChange = (event) => {
    if (event.nativeEvent.oldState === State.ACTIVE) {
      lastScale.current *= event.nativeEvent.scale;
      scale.setValue(1);
    }
  };

  useFocusEffect(
    useCallback(() => {
      const loadCart = async () => {
        const storedCart = await AsyncStorage.getItem("cart");
        const items = storedCart ? JSON.parse(storedCart) : [];
        setCartItems(items);
        setCartCount(items.length);
      };
      loadCart();
    }, [])
  );

  const imageSource =
    food.image && typeof food.image !== "string"
      ? food.image
      : food.image_url
      ? { uri: food.image_url }
      : food.product_image && food.product_image.uri
      ? { uri: food.product_image.uri }
      : require("../assets/images/1.jpg");

  const foodName = food.title || food.prod_desc || "Unnamed Product";
  const foodPrice = parseFloat(food.price || food.prod_unit_price || 0);
  const totalPrice = foodPrice * quantity;
  const isPartyTray = (food.prod_desc || "").toLowerCase().includes("party tray");

  const addToCart = async () => {
    const storedUser = await AsyncStorage.getItem("user");
    const user = storedUser ? JSON.parse(storedUser) : null;
    if (!user) return Alert.alert("Login Required", "Please login to add items to your cart.");
    if (food.prod_qty === 0) return Alert.alert("Out of Stock", "This product is out of stock.");

    const storedCart = await AsyncStorage.getItem("cart");
    let cart = storedCart ? JSON.parse(storedCart) : [];
    const existingIndex = cart.findIndex((item) => item._id === food._id || item.id === food.id);

    if (existingIndex >= 0) cart[existingIndex].quantity += quantity;
    else
      cart.push({
        ...food,
        quantity,
        title: foodName,
        price: foodPrice,
        unitLabel: isPartyTray ? "pax" : "pcs",
      });

    await AsyncStorage.setItem("cart", JSON.stringify(cart));
    setCartItems(cart);
    setCartCount(cart.length);

    if (user._id) {
      await fetch(`${API_URL}/cart/${user._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: cart }),
      });
    }

    Alert.alert("Added to Cart", `${foodName} added successfully (${quantity} ${isPartyTray ? "pax" : "pcs"})!`);
  };

  const orderNow = () => {
    navigation.navigate("Checkoutlist", {
      items: [{ ...food, quantity, unitLabel: isPartyTray ? "pax" : "pcs" }],
      subtotal: totalPrice,
      shippingFee: 50,
      total: totalPrice + 50,
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={28} color={theme.textPrimary} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.textPrimary }]}>Details</Text>
        <TouchableOpacity style={styles.cartIcon} onPress={() => navigation.navigate("Cart")}>
          <Ionicons name="cart" size={28} color={theme.textPrimary} />
          {cartCount > 0 && (
            <View style={styles.redDot}>
              <Text style={styles.cartBadge}>{cartCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Clickable Image */}
      <TouchableOpacity onPress={() => setModalVisible(true)}>
        <Image source={imageSource} style={styles.foodImage} resizeMode="cover" />
      </TouchableOpacity>

      {/* Modal for Zoom */}
      <Modal visible={modalVisible} transparent={true}>
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.modalCloseButton}
            onPress={() => {
              setModalVisible(false);
              lastScale.current = 1;
              scale.setValue(1);
            }}
          >
            <Ionicons name="close" size={30} color="#fff" />
          </TouchableOpacity>

          <PinchGestureHandler
            onGestureEvent={onPinchEvent}
            onHandlerStateChange={onPinchStateChange}
          >
            <Animated.View
              style={{
                flex: 1,
                justifyContent: "center",
                alignItems: "center",
                transform: [{ scale: Animated.multiply(scale, lastScale.current) }],
              }}
            >
              <Image source={imageSource} style={{ width, height }} resizeMode="contain" />
            </Animated.View>
          </PinchGestureHandler>
        </View>
      </Modal>

      {/* Food Info */}
      <Text style={[styles.foodTitle, { color: theme.textPrimary }]}>{foodName}</Text>
      <Text style={[styles.foodPrice, { color: theme.textSecondary }]}>₱{foodPrice}</Text>
      <Text style={[styles.extraText, { color: theme.textSecondary }]}>{food.prod_desc_extra}</Text>

      <View style={styles.row}>
        <Ionicons name="time-outline" size={16} color={theme.textSecondary} />
        <Text style={[styles.timeText, { color: theme.textSecondary }]}>20–30 mins</Text>
      </View>

      <Text style={[styles.servingLabel, { color: theme.textPrimary }]}>
        {isPartyTray ? "Party Tray (Per 1 pax Good for 8 to 10 Person)" : "Single Servings"}
      </Text>
      <View style={[styles.separator, { backgroundColor: theme.border }]} />

      {/* Quantity Selector */}
      <View style={styles.quantityContainer}>
        <Text style={[styles.availableStock, { color: theme.textSecondary }]}>
          Available Stock: {food.prod_qty} {isPartyTray ? "pax" : "pcs"}
        </Text>
        <View style={styles.quantityRow}>
          <TouchableOpacity
            style={[styles.qtyButton, { borderColor: theme.textSecondary }]}
            onPress={() => setQuantity(quantity > 1 ? quantity - 1 : 1)}
          >
            <Text style={[styles.qtyText, { color: theme.textPrimary }]}>-</Text>
          </TouchableOpacity>
          <Text style={[styles.qtyNumber, { color: theme.textPrimary }]}>
            {quantity} {isPartyTray ? "pax" : "pcs"}
          </Text>
          <TouchableOpacity
            style={[
              styles.qtyButton,
              { borderColor: theme.textSecondary, opacity: quantity >= food.prod_qty ? 0.5 : 1 },
            ]}
            onPress={() => setQuantity(quantity + 1)}
            disabled={quantity >= food.prod_qty}
          >
            <Text style={[styles.qtyText, { color: theme.textPrimary }]}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Total */}
      <View style={styles.totalRow}>
        <Text style={[styles.totalText, { color: theme.textPrimary }]}>Total</Text>
        <Text style={[styles.totalPrice, { color: theme.textPrimary }]}>₱{totalPrice}</Text>
      </View>

      {/* Buttons */}
      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[styles.addToCart, { borderColor: theme.textPrimary }, food.prod_qty === 0 && { opacity: 0.5 }]}
          onPress={addToCart}
          disabled={food.prod_qty === 0}
        >
          <Text style={[styles.addToCartText, { color: theme.textPrimary }]}>Add to Cart</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.orderNow, { backgroundColor: theme.buttonBg }]} onPress={orderNow}>
          <Text style={[styles.orderNowText, { color: theme.buttonText }]}>Order Now</Text>
        </TouchableOpacity>
      </View>

      {/* Floating Footer */}
      <View style={{ height: insets.bottom || 30, backgroundColor: theme.bg, position: "absolute", bottom: 0, left: 0, right: 0 }} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 15 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 25, marginTop: 40 },
  backButton: { width: 40, alignItems: "flex-start" },
  headerTitle: { fontSize: 18, fontWeight: "bold", textAlign: "center", flex: 1 },
  cartIcon: { width: 40, alignItems: "flex-end" },
  redDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: "red", position: "absolute", right: -10, top: -5, justifyContent: "center", alignItems: "center" },
  cartBadge: { color: "#fff", fontSize: 10, fontWeight: "bold" },
  foodImage: { width: "100%", height: 220, borderRadius: 12, marginBottom: 15 },
  foodTitle: { fontSize: 22, fontWeight: "bold", marginBottom: 5 },
  foodPrice: { fontSize: 18, marginBottom: 10 },
  extraText: { fontSize: 14, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  timeText: { marginLeft: 4 },
  servingLabel: { fontSize: 14, marginTop: 8 },
  separator: { height: 1, marginVertical: 8 },
  quantityContainer: { marginVertical: 10 },
  availableStock: { fontSize: 12, opacity: 0.5, marginBottom: 4 },
  quantityRow: { flexDirection: "row", alignItems: "center" },
  qtyButton: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 15, paddingVertical: 5 },
  qtyText: { fontSize: 18 },
  qtyNumber: { fontSize: 16, marginHorizontal: 15 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginVertical: 10 },
  totalText: { fontSize: 18 },
  totalPrice: { fontSize: 18, fontWeight: "bold" },
  buttonRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 28 },
  addToCart: { flex: 1, borderWidth: 1, padding: 12, borderRadius: 8, marginRight: 8, alignItems: "center" },
  addToCartText: { fontSize: 16, fontWeight: "bold" },
  orderNow: { flex: 1, padding: 12, borderRadius: 8, marginLeft: 8, alignItems: "center" },
  orderNowText: { fontSize: 16, fontWeight: "bold" },
  modalContainer: { flex: 1, backgroundColor: "black" },
  modalCloseButton: { position: "absolute", top: 50, right: 20, zIndex: 2 },
});

export default Landing;
