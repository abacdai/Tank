// Mr Thank — ESP32 Offline HTTP + WebSocket Shared Room Server (iPhone + Android identical!)
//
// Libraries required in Arduino IDE Library Manager:
//   - ESPAsyncWebServer (by mathieucarbou / ESP32Async)
//   - AsyncTCP (by mathieucarbou / ESP32Async)
//   - ArduinoJson (v7)
//
// Setup steps:
// 1. Run `npm run build && node scripts/pack-esp32.mjs` to create `esp32/data/`.
// 2. Upload `esp32/data/` to the ESP32 using LittleFS uploader (only ~310 KB total!).
// 3. Flash this sketch to the ESP32.
// 4. Phones connect to Wi-Fi "MrThank-LAN" (password: 12345678), open wchem.io.vn ->
//    Đấu LAN P2P -> tap "Vào room có sẵn" (opens http://192.168.4.1/).
//    Works identically on BOTH iPhone (Safari) and Android (Chrome/Brave) — zero SSL error,
//    zero M1/M2 codes, zero QR scanning, zero Bluetooth needed!

#include <WiFi.h>
#include <DNSServer.h>
#include <LittleFS.h>
#include <AsyncTCP.h>
#include <ESPAsyncWebServer.h>
#include <ArduinoJson.h>

#define WIFI_SSID "MrThank-LAN"
#define WIFI_PASS "12345678"
#define SHARED_ROOM_CODE "ESP32A"
#define MAX_PLAYERS 10

AsyncWebServer server(80);
AsyncWebSocket ws("/p2p");
DNSServer dnsServer;

struct PlayerSlot {
  bool active = false;
  uint32_t clientId = 0;
  String id;
  String name;
  String avatarId;
  String skinId;
  String status; // "accepted" | "ready"
  bool isHost = false;
};

static PlayerSlot slots[MAX_PLAYERS];
static bool roomLocked = false;
static uint32_t idCounter = 1;
static String hostToken = "esp-host";

static int findSlotByClient(uint32_t clientId) {
  for (int i = 0; i < MAX_PLAYERS; i++) {
    if (slots[i].active && slots[i].clientId == clientId) return i;
  }
  return -1;
}

static int findSlotById(const String& id) {
  for (int i = 0; i < MAX_PLAYERS; i++) {
    if (slots[i].active && slots[i].id == id) return i;
  }
  return -1;
}

static int findHostSlot() {
  for (int i = 0; i < MAX_PLAYERS; i++) {
    if (slots[i].active && slots[i].isHost) return i;
  }
  return -1;
}

static int countActive() {
  int c = 0;
  for (int i = 0; i < MAX_PLAYERS; i++) {
    if (slots[i].active) c++;
  }
  return c;
}

static void sendTo(uint32_t clientId, const String& payload) {
  ws.text(clientId, payload);
}

static void sendError(uint32_t clientId, const char* reason) {
  JsonDocument doc;
  doc["v"] = 1;
  doc["type"] = "error";
  doc["reason"] = reason;
  String out;
  serializeJson(doc, out);
  sendTo(clientId, out);
}

static void broadcastMembers() {
  int hostIdx = findHostSlot();
  JsonDocument doc;
  doc["v"] = 1;
  doc["type"] = "list";
  JsonArray arr = doc["members"].to<JsonArray>();

  // Put host first (P2PClient expects members[0] to be host)
  if (hostIdx >= 0) {
    JsonObject m = arr.add<JsonObject>();
    m["id"] = slots[hostIdx].id;
    m["name"] = slots[hostIdx].name;
    m["avatarId"] = slots[hostIdx].avatarId;
    m["skinId"] = slots[hostIdx].skinId;
    m["status"] = slots[hostIdx].status;
  }
  for (int i = 0; i < MAX_PLAYERS; i++) {
    if (!slots[i].active || i == hostIdx) continue;
    JsonObject m = arr.add<JsonObject>();
    m["id"] = slots[i].id;
    m["name"] = slots[i].name;
    m["avatarId"] = slots[i].avatarId;
    m["skinId"] = slots[i].skinId;
    m["status"] = slots[i].status;
  }

  String out;
  serializeJson(doc, out);
  for (int i = 0; i < MAX_PLAYERS; i++) {
    if (slots[i].active) sendTo(slots[i].clientId, out);
  }
}

static void resetRoom() {
  for (int i = 0; i < MAX_PLAYERS; i++) {
    slots[i].active = false;
  }
  roomLocked = false;
}

static void handleDisconnect(uint32_t clientId) {
  int idx = findSlotByClient(clientId);
  if (idx < 0) return;
  bool wasHost = slots[idx].isHost;
  slots[idx].active = false;

  if (wasHost) {
    for (int i = 0; i < MAX_PLAYERS; i++) {
      if (slots[i].active) {
        sendError(slots[i].clientId, "Chủ phòng đã rời phòng.");
      }
    }
    resetRoom();
    return;
  }

  if (countActive() == 0) {
    resetRoom();
  } else {
    broadcastMembers();
  }
}

static void handleWsMessage(AsyncWebSocketClient* client, const uint8_t* data, size_t len) {
  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, data, len);
  if (err || doc["v"].as<int>() != 1) return;

  const char* type = doc["type"] | "";
  uint32_t cid = client->id();

  if (strcmp(type, "beat") == 0) {
    sendTo(cid, "{\"v\":1,\"type\":\"beat\"}");
    return;
  }

  if (strcmp(type, "create") == 0 || strcmp(type, "join") == 0) {
    if (findSlotByClient(cid) >= 0) return;
    if (roomLocked) {
      sendError(cid, "Phòng đang chơi trận rồi.");
      return;
    }
    int freeIdx = -1;
    for (int i = 0; i < MAX_PLAYERS; i++) {
      if (!slots[i].active) { freeIdx = i; break; }
    }
    if (freeIdx < 0) {
      sendError(cid, "Phòng đã đủ 10 người chơi.");
      return;
    }

    bool becomeHost = (findHostSlot() < 0);
    JsonObject prof = doc["profile"].as<JsonObject>();
    String pid = String(becomeHost ? "h" : "g") + String(idCounter++);

    slots[freeIdx].active = true;
    slots[freeIdx].clientId = cid;
    slots[freeIdx].id = pid;
    slots[freeIdx].name = String(prof["name"] | "Chiến binh");
    slots[freeIdx].avatarId = String(prof["avatarId"] | "commander");
    slots[freeIdx].skinId = String(prof["skinId"] | "classic");
    slots[freeIdx].status = becomeHost ? "ready" : "accepted";
    slots[freeIdx].isHost = becomeHost;

    JsonDocument reply;
    reply["v"] = 1;
    reply["type"] = "room";
    reply["id"] = pid;
    reply["code"] = SHARED_ROOM_CODE;
    if (becomeHost) reply["token"] = hostToken;
    String out;
    serializeJson(reply, out);
    sendTo(cid, out);

    broadcastMembers();
    return;
  }

  int meIdx = findSlotByClient(cid);
  if (meIdx < 0) return;

  if (strcmp(type, "ready") == 0) {
    slots[meIdx].status = "ready";
    broadcastMembers();
    return;
  }

  if (strcmp(type, "signal") == 0) {
    String targetId = String(doc["id"] | "");
    int targetIdx = findSlotById(targetId);
    if (targetIdx < 0) return;

    JsonDocument fwd;
    fwd["v"] = 1;
    fwd["type"] = "signal";
    fwd["id"] = slots[meIdx].id;
    fwd["data"] = doc["data"];
    String out;
    serializeJson(fwd, out);
    sendTo(slots[targetIdx].clientId, out);
    return;
  }

  if (strcmp(type, "remove") == 0) {
    if (!slots[meIdx].isHost) return;
    String targetId = String(doc["id"] | "");
    int targetIdx = findSlotById(targetId);
    if (targetIdx < 0 || targetIdx == meIdx) return;
    sendError(slots[targetIdx].clientId, "Chủ phòng đã mời bạn rời phòng.");
    slots[targetIdx].active = false;
    broadcastMembers();
    return;
  }

  if (strcmp(type, "lock") == 0) {
    if (!slots[meIdx].isHost) return;
    roomLocked = true;
    sendTo(cid, "{\"v\":1,\"type\":\"locked\"}");
    return;
  }
}

static void onWsEvent(AsyncWebSocket* srv, AsyncWebSocketClient* client,
                      AwsEventType type, void* arg, uint8_t* data, size_t len) {
  if (type == WS_EVT_DISCONNECT || type == WS_EVT_ERROR) {
    handleDisconnect(client->id());
  } else if (type == WS_EVT_DATA) {
    AwsFrameInfo* info = (AwsFrameInfo*)arg;
    if (info->final && info->index == 0 && info->len == len && info->opcode == WS_TEXT) {
      handleWsMessage(client, data, len);
    }
  }
}

void setup() {
  Serial.begin(115200);

  if (!LittleFS.begin(true)) {
    Serial.println("LittleFS mount failed!");
  }

  WiFi.mode(WIFI_AP);
  WiFi.softAP(WIFI_SSID, WIFI_PASS, 1, 0, MAX_PLAYERS);
  IPAddress apIP = WiFi.softAPIP();
  Serial.print("Wi-Fi AP ready: ");
  Serial.print(WIFI_SSID);
  Serial.print("  URL: http://");
  Serial.println(apIP);

  dnsServer.start(53, "*", apIP);

  ws.onEvent(onWsEvent);
  server.addHandler(&ws);

  server.serveStatic("/", LittleFS, "/").setDefaultFile("index.html");

  // Captive portal & SPA fallback
  server.onNotFound([](AsyncWebServerRequest* req) {
    if (LittleFS.exists("/index.html")) {
      req->send(LittleFS, "/index.html", "text/html");
    } else {
      req->send(404, "text/plain", "Upload esp32/data to LittleFS first.");
    }
  });

  server.begin();
}

void loop() {
  dnsServer.processNextRequest();
  ws.cleanupClients();
}
