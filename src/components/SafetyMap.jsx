import { useEffect, useState, useRef } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_CENTER = [28.7041, 77.1025]; // Delhi

const SafetyMap = ({ alerts = [], reports = [], setSelectedAlert }) => {
  const [mapData, setMapData] = useState([]);
  const initialCenterRef = useRef(null);

  // 🔒 Set initial center ONLY ONCE
  if (!initialCenterRef.current) {
    if (alerts.length > 0) {
      // 🔥 Sort alerts by latest time
      const sortedAlerts = [...alerts].sort((a, b) => {
        const timeA = a.time?.seconds || 0;
        const timeB = b.time?.seconds || 0;
        return timeB - timeA; // latest first
      });

      const latest = sortedAlerts.find((a) => a.latlon);
      console.log("Latest alert with location:", latest);
      if (latest) {
        const [lat, lng] = latest.latlon.split(":").map(Number);
        initialCenterRef.current = lat && lng ? [lat, lng] : DEFAULT_CENTER;
      } else {
        initialCenterRef.current = DEFAULT_CENTER;
      }
    } else {
      initialCenterRef.current = DEFAULT_CENTER;
    }
  }

  // 🧠 Prepare map data
  useEffect(() => {
    const combinedData = [];

    // 🚨 SOS Alerts
    alerts.forEach((alert) => {
      if (!alert?.latlon) return;

      const [lat, lng] = alert.latlon.split(":").map(Number);
      if (!lat || !lng) return;

      // 🎨 Severity-based colors
      let color = "#eab308"; // low = yellow
      let fillColor = "#facc15";

      if (alert.severity === "high") {
        color = "#7f1d1d";
        fillColor = "#ef4444"; // red
      } else if (alert.severity === "medium") {
        color = "#c2410c";
        fillColor = "#f97316"; // orange
      }

      combinedData.push({
        id: alert.id,
        type: "alert",
        lat,
        lng,
        color,
        fillColor,
        radius: 10,
        weight: 3,
        fillOpacity: 0.8,
        label: "🚨 SOS ALERT",
        email: alert.email,
        uid: alert.uid,
        status: alert.status,
        category: alert.category || "unknown",
        severity: alert.severity || "low",
        message: alert.message || "No message",
        time: alert.time?.toDate?.().toLocaleString() || "—",
      });
    });

    // 📍 Reports
    reports.forEach((report) => {
      if (!report?.location?.lat || !report?.location?.lng) return;

      const isDanger = report.category === "landslide";

      combinedData.push({
        id: report.id,
        type: "report",
        lat: report.location.lat,
        lng: report.location.lng,
        color: isDanger ? "#991b1b" : "#b45309",
        fillColor: isDanger ? "#dc2626" : "#f97316",
        radius: 8,
        weight: 2,
        fillOpacity: 0.6,
        label: isDanger ? "⚠️ LANDSLIDE" : `📍 ${report.category}`,
        title: report.title,
        time: report.createdAt
          ? new Date(report.createdAt).toLocaleString()
          : "—",
      });
    });

    setMapData(combinedData);
  }, [alerts, reports]);

  return (
    <div className="w-full rounded-2xl overflow-hidden border border-[rgba(18,211,166,0.3)]">
      <div style={{ height: "500px", width: "100%" }}>
        <MapContainer
          center={initialCenterRef.current}
          zoom={13}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution="&copy; OpenStreetMap contributors"
          />

          {mapData.map((data) => (
            <CircleMarker
              key={`${data.type}-${data.id}-${data.lat}-${data.lng}`}
              center={[data.lat, data.lng]}
              radius={data.radius}
              fillColor={data.fillColor}
              color={data.color}
              weight={data.weight}
              opacity={1}
              fillOpacity={data.fillOpacity}
              eventHandlers={{
                click: () => {
                  if (data.type === "alert" && setSelectedAlert) {
                    setSelectedAlert(data); // 🔥 Opens dashboard popup
                  }
                },
              }}
            >
              <Popup>
                <div className="text-sm w-52">
                  <p className="font-bold text-red-600 mb-2">{data.label}</p>

                  {data.type === "alert" ? (
                    <div className="space-y-1 text-xs">
                      <p>
                        <b>Email:</b> {data.email}
                      </p>
                      <p>
                        <b>Message:</b> {data.message}
                      </p>

                      <p>
                        <b>Type:</b>{" "}
                        <span className="text-blue-400">{data.category}</span>
                      </p>

                      <p>
                        <b>Severity:</b>{" "}
                        <span
                          className={`px-2 py-1 rounded text-white ${
                            data.severity === "high"
                              ? "bg-red-600"
                              : data.severity === "medium"
                                ? "bg-orange-500"
                                : "bg-yellow-400 text-black"
                          }`}
                        >
                          {data.severity}
                        </span>
                      </p>

                      <p className="text-gray-600 mt-2">{data.time}</p>
                    </div>
                  ) : (
                    <div className="space-y-1 text-xs">
                      <p>
                        <b>Report:</b> {data.title}
                      </p>
                      <p className="text-gray-600 mt-2">{data.time}</p>
                    </div>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>

      {/* 📘 Legend */}
      <div className="bg-[rgba(8,12,22,0.95)] p-4 border-t border-[rgba(18,211,166,0.3)]">
        <p className="text-xs text-gray-400 mb-2">Legend:</p>

        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-red-500" />
            <span className="text-gray-300">High Severity SOS</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-orange-500" />
            <span className="text-gray-300">Medium Severity SOS</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-yellow-400" />
            <span className="text-gray-300">Low Severity SOS</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-700" />
            <span className="text-gray-300">Landslide Report</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-orange-500" />
            <span className="text-gray-300">Other Reports</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SafetyMap;
