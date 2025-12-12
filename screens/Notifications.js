import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import React, { useContext, useEffect, useState, useRef } from "react";
import {
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
  Alert,
  Animated,
  Vibration,
  RefreshControl,
} from "react-native";
import { ThemeContext } from "../contexts/ThemeContext";

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function Notifications() {
  const navigation = useNavigation();
  const { darkMode } = useContext(ThemeContext);

  const fadeAnim = useRef(new Animated.Value(1)).current;

  const theme = {
    bg: darkMode ? "#0B0B0B" : "#FAFAFA",
    card: darkMode ? "#1C1C1E" : "#FFFFFF",
    text: darkMode ? "#F5F5F5" : "#1C1C1E",
    subText: darkMode ? "#A1A1A1" : "#666",
    primary: darkMode ? "#3B82F6" : "#2563EB",
    danger: darkMode ? "#F87171" : "#DC2626",
    border: darkMode ? "#2C2C2E" : "#E5E5E5",
  };

  const [notifications, setNotifications] = useState([]);
  const [visibleList, setVisibleList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const PAGE_SIZE = 10;
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    const loadUser = async () => {
      const userData = await AsyncStorage.getItem("user");
      if (userData) {
        const parsedUser = JSON.parse(userData);
        setUserId(parsedUser.id);
        await loadNotifications(parsedUser.id);
      } else {
        setLoading(false);
      }
    };
    loadUser();
  }, []);

  const loadNotifications = async (uid) => {
    try {
      setLoading(true);
      const stored = await AsyncStorage.getItem(`notifications_${uid}`);
      const data = stored ? JSON.parse(stored) : [];

      const cleaned = data.map((n, idx) => ({
        ...n,
        type: (n.type || "Unknown").toLowerCase(),
        message: n.message || `Order #${n.orderId || "N/A"} status updated.`,
        _uniqueKey: `${n._id || n.orderId || "notif"}-${
          n.type || "unknown"
        }-${idx}`,
      }));

      setNotifications(cleaned);
      setVisibleList(cleaned.slice(0, PAGE_SIZE));
    } catch (err) {
      console.error("Error loading notifications:", err);
    } finally {
      setLoading(false);
    }
  };

  const triggerFade = () => {
    Animated.sequence([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const refreshNotifications = async () => {
    if (!userId) return;
    setRefreshing(true);
    await loadNotifications(userId);
    triggerFade();
    setRefreshing(false);
  };

  const handlePullStart = () => {
    Vibration.vibrate(5);
  };

  const loadMore = () => {
    if (visibleList.length >= notifications.length) return;
    const next = notifications.slice(
      visibleList.length,
      visibleList.length + PAGE_SIZE
    );
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setVisibleList([...visibleList, ...next]);
  };

  const clearNotifications = async () => {
    Alert.alert("Clear All", "Delete all notifications?", [
      { text: "Cancel" },
      {
        text: "Yes",
        onPress: async () => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          await AsyncStorage.removeItem(`notifications_${userId}`);
          setNotifications([]);
          setVisibleList([]);
        },
      },
    ]);
  };

  const getStatusColor = (status) => {
    if (!status) return theme.subText;
    const s = status.toLowerCase();
    if (s === "pending") return "#FACC15"; // Yellow
    if (s === "completed") return "#4ADE80"; // Green
    if (s === "cancelled" || s === "cancel") return "#F87171"; // Red
    return theme.subText;
  };

  const groupByDate = (list = []) =>
    list.reduce((g, n) => {
      const d = n.createdAt ? new Date(n.createdAt).toDateString() : "Unknown";
      g[d] = g[d] || [];
      g[d].push(n);
      return g;
    }, {});

  const grouped = groupByDate(visibleList);

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Header */}
      <View
        style={[
          styles.headerContainer,
          { borderBottomColor: theme.border, backgroundColor: theme.bg },
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>

        <Text style={[styles.headerTitle, { color: theme.text }]}>
          Notifications
        </Text>

        {notifications.length > 0 ? (
          <TouchableOpacity onPress={clearNotifications} style={styles.clearBtn}>
            <Ionicons name="trash-outline" size={22} color={theme.danger} />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 22 }} />
        )}
      </View>

      {/* Color Legend */}
      {visibleList.length > 0 && (
        <View style={styles.legendContainer}>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: "#F87171" }]}
            />
            <Text style={[styles.legendText, { color: theme.text }]}>
              Cancelled
            </Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: "#FACC15" }]}
            />
            <Text style={[styles.legendText, { color: theme.text }]}>Pending</Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: "#4ADE80" }]}
            />
            <Text style={[styles.legendText, { color: theme.text }]}>
              Completed
            </Text>
          </View>
        </View>
      )}

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={[styles.loadingText, { color: theme.subText }]}>
            Loading...
          </Text>
        </View>
      ) : visibleList.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons
            name="notifications-off-outline"
            size={60}
            color={theme.subText}
          />
          <Text style={[styles.emptyText, { color: theme.subText }]}>
            No notifications yet
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator
          contentContainerStyle={{ paddingBottom: 50 }}
          onScrollBeginDrag={handlePullStart}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refreshNotifications}
              tintColor="transparent"
              colors={["transparent"]}
              progressBackgroundColor="transparent"
            />
          }
          onMomentumScrollEnd={(e) => {
            const { layoutMeasurement, contentOffset, contentSize } =
              e.nativeEvent;
            const isBottom =
              layoutMeasurement.height + contentOffset.y >=
              contentSize.height - 20;
            if (isBottom) loadMore();
          }}
        >
          {Object.entries(grouped).map(([date, notifs]) => (
            <View key={date} style={{ marginBottom: 18 }}>
              <Text
                style={{
                  color: theme.primary,
                  fontSize: 16,
                  fontWeight: "700",
                  marginBottom: 8,
                }}
              >
                {date}
              </Text>

              {notifs.map((notif) => (
                <Animated.View
                  key={notif._uniqueKey}
                  style={{ opacity: fadeAnim }}
                >
                  <View
                    style={[
                      styles.notificationCard,
                      {
                        backgroundColor: theme.card,
                        borderColor: theme.border,
                        shadowColor: darkMode ? "#000" : "#999",
                      },
                    ]}
                  >
                    <View style={styles.notifHeader}>
                      <View style={{ flexDirection: "row", flex: 1 }}>
                        <View
                          style={[
                            styles.iconCircle,
                            {
                              backgroundColor: getStatusColor(notif.type) + "33",
                              marginTop: 2,
                            },
                          ]}
                        >
                          <Ionicons
                            name="notifications-outline"
                            size={20}
                            color={getStatusColor(notif.type)}
                          />
                        </View>

                        <Text style={[styles.messageText, { color: theme.text }]}>
                          {notif.message}
                        </Text>
                      </View>
                    </View>

                    {notif.type && notif.type !== "Unknown" && (
                      <Text
                        style={{
                          color: getStatusColor(notif.type),
                          fontSize: 13,
                          fontWeight: "600",
                          marginTop: 6,
                        }}
                      >
                        {notif.type.charAt(0).toUpperCase() +
                          notif.type.slice(1)}
                      </Text>
                    )}

                    <Text style={[styles.dateText, { color: theme.subText }]}>
                      {notif.createdAt
                        ? new Date(notif.createdAt).toLocaleString()
                        : ""}
                    </Text>
                  </View>
                </Animated.View>
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    marginTop: 40,
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 22, fontWeight: "700", letterSpacing: 0.3 },
  clearBtn: { padding: 4 },
  legendContainer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 12,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 4,
  },
  legendText: { fontSize: 13 },
  scroll: { paddingHorizontal: 16, paddingTop: 8 },
  notificationCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  notifHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  messageText: { flex: 1, marginLeft: 10, fontSize: 15.5, lineHeight: 20 },
  dateText: { fontSize: 12.5, marginTop: 6 },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center" },
  loadingText: { marginTop: 10, opacity: 0.7 },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 80,
  },
  emptyText: { fontSize: 16, marginTop: 10, opacity: 0.7 },
});
