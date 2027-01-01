export function sendMockSMS({ message, sensorType, value }) {
  const alert = {
    service: "Mock SMS",
    sensorType,
    value,
    message,
    sentAt: new Date().toISOString(),
  };

  console.log("MOCK SMS ALERT:", alert);

  return alert;
}
