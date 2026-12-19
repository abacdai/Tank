// Mr Thank — ESP32 BLE Relay (BitChat-style offline signaling bridge)
// Flash with Arduino IDE (ESP32 board package 2.x or 3.x). No extra libraries needed!
//
// How it works:
// 1. Optional: Creates a local Wi-Fi AP "MrThank-LAN" (password: 12345678) with no Internet,
//    so all phones can connect to the same Wi-Fi for WebRTC gameplay (or use a phone Hotspot).
// 2. Runs a tiny BLE GATT mailbox service that relays WebRTC handshake chunks between up to
//    4 phones automatically — no QR scanning and no M1/M2 code typing needed.
//
// Note: Works on Android Chrome/Brave (iOS Safari does not support Web Bluetooth).

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>
#include <WiFi.h>

#define ENABLE_WIFI_AP 1
#define WIFI_SSID "MrThank-LAN"
#define WIFI_PASS "12345678"

#define SERVICE_UUID "7b4d0001-9c2a-4f10-b3d8-2a7e5c1f0901"
#define RX_CHAR_UUID "7b4d0002-9c2a-4f10-b3d8-2a7e5c1f0901" // Phone -> ESP32 (Write)
#define TX_CHAR_UUID "7b4d0003-9c2a-4f10-b3d8-2a7e5c1f0901" // ESP32 -> Phone (Notify)

#define QUEUE_SLOTS 32
#define MAX_PKT_LEN 220

struct RelayPacket {
  uint8_t data[MAX_PKT_LEN];
  size_t len;
};

static RelayPacket queueBuf[QUEUE_SLOTS];
static volatile uint8_t qHead = 0;
static volatile uint8_t qTail = 0;
static portMUX_TYPE qMux = portMUX_INITIALIZER_UNLOCKED;

static BLECharacteristic* txChar = nullptr;
static volatile uint32_t connectedCount = 0;
static volatile bool needAdvertise = false;

class RelayServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer* server) override {
    connectedCount++;
    // Keep advertising so additional phones can connect at the same time
    needAdvertise = true;
  }

  void onDisconnect(BLEServer* server) override {
    if (connectedCount > 0) connectedCount--;
    needAdvertise = true;
  }
};

class RxCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic* ch) override {
    auto val = ch->getValue();
    size_t len = val.length();
    if (len == 0 || len > MAX_PKT_LEN) return;

    portENTER_CRITICAL(&qMux);
    uint8_t next = (qHead + 1) % QUEUE_SLOTS;
    if (next != qTail) {
      memcpy(queueBuf[qHead].data, val.c_str(), len);
      queueBuf[qHead].len = len;
      qHead = next;
    }
    portEXIT_CRITICAL(&qMux);
  }
};

void setup() {
  Serial.begin(115200);

#if ENABLE_WIFI_AP
  WiFi.mode(WIFI_AP);
  WiFi.softAP(WIFI_SSID, WIFI_PASS);
  Serial.print("Wi-Fi AP ready: ");
  Serial.print(WIFI_SSID);
  Serial.print("  IP: ");
  Serial.println(WiFi.softAPIP());
#endif

  BLEDevice::init("MrThank-Relay");
  BLEDevice::setMTU(247);

  BLEServer* server = BLEDevice::createServer();
  server->setCallbacks(new RelayServerCallbacks());

  BLEService* service = server->createService(SERVICE_UUID);

  txChar = service->createCharacteristic(
    TX_CHAR_UUID,
    BLECharacteristic::PROPERTY_NOTIFY
  );
  txChar->addDescriptor(new BLE2902());

  BLECharacteristic* rxChar = service->createCharacteristic(
    RX_CHAR_UUID,
    BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR
  );
  rxChar->setCallbacks(new RxCallbacks());

  service->start();

  BLEAdvertising* adv = BLEDevice::getAdvertising();
  adv->addServiceUUID(SERVICE_UUID);
  adv->setScanResponse(true);
  adv->setMinPreferred(0x06);
  BLEDevice::startAdvertising();

  Serial.println("BLE Relay ready: MrThank-Relay");
}

void loop() {
  if (needAdvertise) {
    needAdvertise = false;
    delay(40);
    BLEDevice::startAdvertising();
  }

  RelayPacket pkt;
  bool hasPkt = false;

  portENTER_CRITICAL(&qMux);
  if (qTail != qHead) {
    pkt.len = queueBuf[qTail].len;
    memcpy(pkt.data, queueBuf[qTail].data, pkt.len);
    qTail = (qTail + 1) % QUEUE_SLOTS;
    hasPkt = true;
  }
  portEXIT_CRITICAL(&qMux);

  if (hasPkt && txChar != nullptr && connectedCount > 0) {
    txChar->setValue(pkt.data, pkt.len);
    txChar->notify();
    delay(12);
  } else {
    delay(5);
  }
}
