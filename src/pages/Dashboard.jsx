import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth, db } from "../firebase";
import {
  LogOut,
  User,
  MapPin,
  Navigation,
  CreditCard,
  Copy,
  Check,
  AlertTriangle,
  Flag,
} from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  collection,
} from "firebase/firestore";
import { sendSOSAlert } from "../api/sosAlert";
import { submitReport } from "../api/reportAlert";
import { useTranslation } from "react-i18next";

// Fix for default marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:
    "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

// Component to update map center
function MapUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, 15);
    }
  }, [center, map]);
  return null;
}

// Reusable labeled row with optional copy button and graceful fallbacks
function FieldRow({ label, value, loading, copyable }) {
  const [copied, setCopied] = useState(false);

  const displayValue = loading
    ? "…"
    : value && String(value).trim().length
      ? value
      : "Not provided";

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(String(value ?? ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };

  return (
    <div className="flex items-center gap-3 bg-[rgba(2,16,42,0.8)] rounded p-3">
      <span className="text-gray-400 shrink-0 min-w-27.5">{label}</span>
      <span
        className="text-white/90 break-all grow"
        title={loading ? "" : String(value ?? "")}
      >
        {displayValue}
      </span>
      {copyable && !loading && value && (
        <button
          type="button"
          onClick={onCopy}
          className="ml-auto inline-flex items-center gap-1 text-[rgba(18,211,166,1)] hover:text-[rgba(18,211,166,0.8)] transition"
          title="Copy"
        >
          {copied ? (
            <Check className="w-4 h-4" />
          ) : (
            <Copy className="w-4 h-4" />
          )}
        </button>
      )}
    </div>
  );
}

const Dashboard = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [location, setLocation] = useState(null);
  const [error, setError] = useState("");
  const [tracking, setTracking] = useState(false);
  const [watchId, setWatchId] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [sosOpen, setSosOpen] = useState(false);
  const [sosSending, setSosSending] = useState(false);
  const [sosError, setSosError] = useState("");
  const [sosSuccess, setSosSuccess] = useState(false);
  const [sosLocationError, setSosLocationError] = useState("");
  const [locatingForSos, setLocatingForSos] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSending, setReportSending] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportForm, setReportForm] = useState({
    title: "",
    description: "",
    category: "general",
  });

  const [message, setMessage] = useState("");

  const sosRef = collection(db, "location");

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      if (currentUser) {
        setUser(currentUser);
        setLoading(false);
        // Request location on component mount
        requestLocation();
        // Fetch profile
        (async () => {
          try {
            console.log("Fetching profile for user:", currentUser.uid);
            const snap = await getDoc(doc(db, "users", currentUser.uid));
            if (snap.exists()) {
              const profileData = snap.data();
              console.log("Profile data loaded:", profileData);
              setProfile(profileData);
            } else {
              console.log(
                "No profile document found for user, creating a basic profile stub",
              );
              const stub = {
                email: currentUser.email || "",
                name: currentUser.displayName || "",
                createdAt: serverTimestamp(),
                idDocumentUrl: "",
              };
              try {
                await setDoc(doc(db, "users", currentUser.uid), stub, {
                  merge: true,
                });
                setProfile(stub);
              } catch (writeErr) {
                console.error("Failed to create profile stub:", writeErr);
                setProfile(null);
              }
            }
          } catch (e) {
            console.error("Failed to load profile:", e);
          } finally {
            setProfileLoading(false);
          }
        })();
      } else {
        navigate("/register");
      }
    });

    return unsubscribe;
  }, [navigate]);

  const getPositionPromise = (options) =>
    new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, options);
    });

  const formatGeolocationError = (err) => {
    if (err?.code === 1) {
      return "Location access was denied. Please enable location on your device and allow location access for this website, then try again.";
    }
    if (err?.code === 2) {
      return "Device location is turned off or unavailable. Please turn on location services and allow access for this website.";
    }
    if (err?.code === 3) {
      return "Location request timed out. Please make sure location is enabled and allow access to send SOS.";
    }
    return "Unable to retrieve your location. Please turn on location services and grant website access.";
  };

  const requestLocationAsync = useCallback(async () => {
    if (!navigator.geolocation) {
      const msg = "Geolocation is not supported by your browser.";
      setError(msg);
      throw new Error(msg);
    }

    try {
      let position;
      try {
        position = await getPositionPromise({
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      } catch (firstErr) {
        if (firstErr?.code === 1) throw firstErr;
        // Retry with standard accuracy in case GPS lock timed out indoors
        position = await getPositionPromise({
          enableHighAccuracy: false,
          timeout: 8000,
          maximumAge: 0,
        });
      }

      const { latitude, longitude } = position.coords;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        throw new Error("Received invalid coordinates from device location.");
      }

      const coords = [latitude, longitude];
      setLocation(coords);
      setError("");
      setSosLocationError("");
      return coords;
    } catch (err) {
      const friendlyMsg =
        err instanceof Error && err.message && !("code" in err)
          ? err.message
          : formatGeolocationError(err);
      setError(friendlyMsg);
      console.error("Geolocation error:", err);
      throw new Error(friendlyMsg);
    }
  }, []);

  const requestLocation = useCallback(() => {
    requestLocationAsync().catch(() => {});
  }, [requestLocationAsync]);

  // Automatically re-check coordinates if the user grants permission while the SOS modal is open
  useEffect(() => {
    if (!sosOpen || location || !navigator.permissions?.query) return;

    let permStatus;
    let cancelled = false;

    navigator.permissions
      .query({ name: "geolocation" })
      .then((status) => {
        if (cancelled) return;
        permStatus = status;
        if (status.state === "granted") {
          requestLocationAsync().catch(() => {});
        }
        status.onchange = () => {
          if (!cancelled && status.state === "granted") {
            requestLocationAsync().catch(() => {});
          }
        };
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, [sosOpen, location, requestLocationAsync]);

  const startTracking = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported");
      return;
    }

    const id = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setLocation([latitude, longitude]);
        setError("");
      },
      (err) => {
        setError("Error tracking location: " + err.message);
        console.error("Tracking error:", err);
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 5000 },
    );

    setWatchId(id);
    setTracking(true);
  };

  const stopTracking = () => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      setWatchId(null);
      setTracking(false);
    }
  };

  const handleLogout = async () => {
    if (tracking) stopTracking();
    try {
      await signOut(auth);
      navigate("/");
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  const handleRequestLocationForSos = async () => {
    setLocatingForSos(true);
    setSosLocationError("");
    try {
      const coords = await requestLocationAsync();
      return coords;
    } catch (locErr) {
      setSosLocationError(locErr.message);
      return null;
    } finally {
      setLocatingForSos(false);
    }
  };

  const handleOpenSosModal = () => {
    setSosOpen(true);
    setSosError("");
    setSosSuccess(false);
    setSosLocationError("");
    if (!location) {
      handleRequestLocationForSos();
    }
  };

  const sendSOS = async () => {
    console.log(user);
    if (!user) {
      console.error("No user found");
      setSosError("User not authenticated");
      return;
    }

    setSosError("");
    setSosSuccess(false);
    setSosLocationError("");

    let activeLocation = location;
    const hasCoords =
      Array.isArray(activeLocation) &&
      Number.isFinite(activeLocation[0]) &&
      Number.isFinite(activeLocation[1]);

    if (!hasCoords) {
      activeLocation = await handleRequestLocationForSos();
      if (
        !Array.isArray(activeLocation) ||
        !Number.isFinite(activeLocation[0]) ||
        !Number.isFinite(activeLocation[1])
      ) {
        // Keep SOS modal open and ask user to enable/grant location before sending
        return;
      }
    }

    console.log("Sending SOS alert...");
    setSosSending(true);

    try {
      const alertData = {
        uid: user.uid,
        email: user.email || null,
        message: message,
        latlon: `${activeLocation[0]}:${activeLocation[1]}`,
        time: serverTimestamp(),
        status: "active",
      };

      console.log("Alert data:", alertData);
      const result = await sendSOSAlert(alertData);

      if (result.success) {
        console.log("SOS alert sent successfully:", result.data);
        setSosSuccess(true);
        setSosOpen(false);

        // Clear success message after 5 seconds
        setTimeout(() => setSosSuccess(false), 5000);
      } else {
        throw new Error(result.error || "Failed to send alert");
      }
    } catch (e) {
      console.error("Failed to send SOS:", e);
      setSosError(`Failed to send SOS: ${e.message}`);
      setSosOpen(false);
    } finally {
      setSosSending(false);
    }
  };

  const sendReport = async () => {
    if (!user) {
      setReportError("User not authenticated");
      return;
    }

    if (!reportForm.title.trim()) {
      setReportError("Report title is required");
      return;
    }

    console.log("Submitting report to MongoDB...");
    setReportSending(true);
    setReportError("");
    setReportSuccess(false);

    try {
      const reportData = {
        uid: user.uid,
        email: user.email || null,
        title: reportForm.title,
        description: reportForm.description,
        category: reportForm.category,
        location: location ? { lat: location[0], lng: location[1] } : null,
      };

      console.log("Report data:", reportData);
      const result = await submitReport(reportData);

      if (result.success) {
        console.log("Report submitted successfully:", result.data);
        setReportSuccess(true);
        setReportOpen(false);
        setReportForm({ title: "", description: "", category: "general" });

        // Clear success message after 5 seconds
        setTimeout(() => setReportSuccess(false), 5000);
      } else {
        throw new Error(result.error || "Failed to submit report");
      }
    } catch (e) {
      console.error("Failed to submit report:", e);
      setReportError(`Failed to submit report: ${e.message}`);
    } finally {
      setReportSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[rgba(2,16,42,1)] flex items-center justify-center">
        <div className="text-white text-2xl">{t("loading")}...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[rgba(2,16,42,1)] text-white py-8 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-12">
          <h1 className="text-4xl font-bold">{t("dashboard")}</h1>
          <div className="flex items-center gap-3 z-9999">
            <button
              type="button"
              onClick={() => {
                setReportOpen(true);
                setReportError("");
                setReportSuccess(false);
              }}
              className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700 px-6 py-3 rounded-lg transition font-semibold"
              title="Submit Report"
            >
              <Flag className="w-5 h-5" /> {t("report")}
            </button>
            <button
              type="button"
              onClick={handleOpenSosModal}
              className="flex items-center gap-2 bg-red-700 hover:bg-red-800 px-6 py-3 rounded-lg transition shadow-[0_0_20px_rgba(239,68,68,0.4)] font-semibold"
              title="Send SOS Alert"
            >
              <AlertTriangle className="w-5 h-5" /> {t("sosa")}
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 bg-gray-700 hover:bg-gray-800 px-6 py-3 rounded-lg transition"
            >
              <LogOut className="w-5 h-5" />
              {t("logout")}
            </button>
          </div>
        </div>

        {sosSuccess && (
          <div className="bg-green-500/15 border border-green-500 text-green-400 px-4 py-3 rounded-lg mb-6">
            {t("sosass")}
          </div>
        )}
        {sosError && (
          <div className="bg-red-500/15 border border-red-500 text-red-400 px-4 py-3 rounded-lg mb-6">
            {sosError}
          </div>
        )}
        {reportSuccess && (
          <div className="bg-green-500/15 border border-green-500 text-green-400 px-4 py-3 rounded-lg mb-6">
            {t("rss")}
          </div>
        )}
        {reportError && (
          <div className="bg-red-500/15 border border-red-500 text-red-400 px-4 py-3 rounded-lg mb-6">
            {reportError}
          </div>
        )}

        <SosModal
          open={sosOpen}
          onClose={() => setSosOpen(false)}
          onConfirm={sendSOS}
          sending={sosSending}
          locating={locatingForSos}
          location={location}
          locationError={sosLocationError}
          onRequestLocation={handleRequestLocationForSos}
          message={message}
          setMessage={setMessage}
        />

        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          onConfirm={sendReport}
          sending={reportSending}
          formData={reportForm}
          setFormData={setReportForm}
        />

        {error && (
          <div className="bg-red-500/20 border border-red-500 text-red-400 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* User Info Card */}
          <div className="lg:col-span-1 bg-[rgba(8,12,22,0.95)] border border-[rgba(18,211,166,0.3)] rounded-2xl p-8 shadow-[0_0_30px_rgba(18,211,166,0.2)]">
            <div className="flex items-center gap-4 mb-8">
              <div className="bg-[rgba(18,211,166,0.2)] p-4 rounded-full">
                <User className="w-12 h-12 text-[rgba(18,211,166,1)]" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">Welcome!</h2>
                <p className="text-gray-400 text-sm mt-2">{user?.email}</p>
              </div>
            </div>

            <div className="border-t border-[rgba(18,211,166,0.2)] pt-6">
              <h3 className="text-lg font-semibold mb-4">Digital Tourist ID</h3>
              <div className="bg-[rgba(18,211,166,0.1)] border border-[rgba(18,211,166,0.3)] rounded-lg p-4">
                <p className="text-gray-400 text-xs mb-2">User ID</p>
                <div className="flex items-center gap-2">
                  <p
                    className="text-white font-mono text-sm break-all"
                    title={user?.uid}
                  >
                    {user?.uid}
                  </p>
                  {user?.uid && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(user.uid);
                        } catch {}
                      }}
                      className="inline-flex items-center gap-1 text-[rgba(18,211,166,1)] hover:text-[rgba(18,211,166,0.8)] transition"
                      title="Copy User ID"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Personal Information */}
            <div className="border-t border-[rgba(18,211,166,0.2)] pt-6 mt-6">
              <h3 className="text-lg font-semibold mb-4">{t("pi")}</h3>
              {profileLoading ? (
                <div className="text-gray-400 text-sm">{t("lp")}...</div>
              ) : (
                <div className="space-y-3 text-sm">
                  {!profile && (
                    <div className="bg-yellow-500/15 border border-yellow-500 text-yellow-400 px-4 py-3 rounded-lg text-sm">
                      <p className="font-semibold mb-1">{t("pnff")}</p>
                      <p className="text-xs text-yellow-200">
                        {t("dimagkharab")}
                      </p>
                    </div>
                  )}
                  <FieldRow
                    label="Name"
                    value={profile?.name || user?.displayName}
                    loading={profileLoading}
                    copyable
                  />
                  <FieldRow
                    label="Email"
                    value={user?.email}
                    loading={false}
                    copyable
                  />
                  <FieldRow
                    label="Phone"
                    value={profile?.phone || user?.phoneNumber}
                    loading={profileLoading}
                    copyable
                  />
                  <FieldRow
                    label="Nationality"
                    value={profile?.nationality}
                    loading={profileLoading}
                  />
                  <FieldRow
                    label="Destination"
                    value={profile?.destination}
                    loading={profileLoading}
                  />
                </div>
              )}
            </div>

            {/* ID Information */}
            <div className="border-t border-[rgba(18,211,166,0.2)] pt-6 mt-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[rgba(18,211,166,1)]" />
                ID Information
              </h3>
              {profileLoading ? (
                <div className="text-gray-400 text-sm">{t("lii")}...</div>
              ) : !profile ? (
                <div className="text-gray-400 text-sm">{t("npda")}</div>
              ) : (
                <div className="space-y-3 text-sm">
                  <FieldRow
                    label="ID Type"
                    value={profile?.idType}
                    loading={profileLoading}
                  />
                  <FieldRow
                    label="ID Number"
                    value={profile?.idNumber}
                    loading={profileLoading}
                    copyable
                  />
                  {profile?.idDocumentUrl ? (
                    <a
                      href={profile.idDocumentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-center bg-[rgba(18,211,166,0.2)] hover:bg-[rgba(18,211,166,0.3)] text-[rgba(18,211,166,1)] font-semibold py-2 px-4 rounded-lg transition"
                    >
                      {t("vuid")}
                    </a>
                  ) : (
                    <div className="text-xs text-gray-400">{t("nidu")}</div>
                  )}
                </div>
              )}
            </div>

            {/* GPS Tracking Controls */}
            <div className="border-t border-[rgba(18,211,166,0.2)] pt-6 mt-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Navigation className="w-5 h-5 text-[rgba(18,211,166,1)]" />
                {t("gpst")}
              </h3>
              <div className="space-y-3">
                <button
                  onClick={requestLocation}
                  className="w-full bg-[rgba(18,211,166,0.2)] hover:bg-[rgba(18,211,166,0.3)] text-[rgba(18,211,166,1)] font-semibold py-2 px-4 rounded-lg transition"
                >
                  {t("gcl")}
                </button>
                <button
                  onClick={tracking ? stopTracking : startTracking}
                  className={`w-full font-semibold py-2 px-4 rounded-lg transition ${
                    tracking
                      ? "bg-red-600 hover:bg-red-700 text-white"
                      : "bg-green-600 hover:bg-green-700 text-white"
                  }`}
                >
                  {tracking ? "Stop Tracking" : "Start Tracking"}
                </button>
              </div>

              {location && (
                <div className="mt-4 bg-[rgba(18,211,166,0.1)] border border-[rgba(18,211,166,0.3)] rounded-lg p-3 text-sm">
                  <p className="text-gray-400 mb-2">{t("curl")}</p>
                  <p className="text-white font-mono">
                    {location[0].toFixed(6)}, {location[1].toFixed(6)}
                  </p>
                  {tracking && (
                    <p className="text-green-400 text-xs mt-2 animate-pulse">
                      ● {t("lt")}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Map Card */}
          <div className="lg:col-span-2 bg-[rgba(8,12,22,0.95)] border border-[rgba(18,211,166,0.3)] rounded-2xl p-6 shadow-[0_0_30px_rgba(18,211,166,0.2)]">
            <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[rgba(18,211,166,1)]" />
              {t("lm")}
            </h3>
            {location ? (
              <div className="h-96 rounded-lg overflow-hidden border border-[rgba(18,211,166,0.2)]">
                <MapContainer
                  center={location}
                  zoom={15}
                  scrollWheelZoom={false}
                  className="h-full w-full"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <Marker position={location}>
                    <Popup>
                      <div className="text-sm">
                        <p className="font-semibold">{t("yl")}</p>
                        <p className="text-xs text-gray-600">
                          {location[0].toFixed(6)}, {location[1].toFixed(6)}
                        </p>
                      </div>
                    </Popup>
                  </Marker>
                  <MapUpdater center={location} />
                </MapContainer>
              </div>
            ) : (
              <div className="h-96 rounded-lg bg-[rgba(2,16,42,0.8)] border border-[rgba(18,211,166,0.2)] flex items-center justify-center">
                <p className="text-gray-400">{t("enableloc")}</p>
              </div>
            )}
          </div>
        </div>

        {/* Additional Info */}
        <div className="mt-6 bg-[rgba(8,12,22,0.95)] border border-[rgba(18,211,166,0.3)] rounded-2xl p-8 shadow-[0_0_30px_rgba(18,211,166,0.2)]">
          <h3 className="text-xl font-semibold mb-4">{t("aydti")}</h3>
          <p className="text-gray-300 mb-4">{t("thakgya")}</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[rgba(18,211,166,0.1)] border border-[rgba(18,211,166,0.3)] rounded-lg p-4">
              <h4 className="font-semibold text-[rgba(18,211,166,1)] mb-2">
                {t("status")}
              </h4>
              <p className="text-gray-300">{t("anv")}</p>
            </div>
            <div className="bg-[rgba(18,211,166,0.1)] border border-[rgba(18,211,166,0.3)] rounded-lg p-4">
              <h4 className="font-semibold text-[rgba(18,211,166,1)] mb-2">
                {t("regmail")}
              </h4>
              <p className="text-gray-300 break-all">{user?.email}</p>
            </div>
            <div className="bg-[rgba(18,211,166,0.1)] border border-[rgba(18,211,166,0.3)] rounded-lg p-4">
              <h4 className="font-semibold text-[rgba(18,211,166,1)] mb-2">
                {t("lu")}
              </h4>
              <p className="text-gray-300">{new Date().toLocaleDateString()}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Lightweight modal component for SOS confirmation
const SosModal = ({
  open,
  onClose,
  onConfirm,
  sending,
  locating,
  location,
  locationError,
  onRequestLocation,
  message,
  setMessage,
}) => {
  if (!open) return null;
  const hasLocation =
    Array.isArray(location) &&
    Number.isFinite(location[0]) &&
    Number.isFinite(location[1]);

  return (
    <div className="fixed inset-0 z-9999 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-9999 w-[90%] max-w-md bg-[rgba(8,12,22,0.98)] border border-red-500/40 rounded-xl p-6 shadow-[0_0_30px_rgba(239,68,68,0.3)]">
        <div className="flex items-center gap-2 text-red-400 mb-3">
          <AlertTriangle className="w-5 h-5" />
          <h4 className="text-lg font-semibold">Confirm SOS Alert</h4>
        </div>
        <p className="text-gray-300 mb-4">
          This will send an emergency alert with your account details and live
          GPS coordinates. Only use this if you are in danger.
        </p>

        {hasLocation ? (
          <div className="mb-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 flex items-center gap-2">
            <MapPin className="w-4 h-4 shrink-0" />
            <span>
              Location ready: {location[0].toFixed(5)}, {location[1].toFixed(5)}
            </span>
          </div>
        ) : (
          <div className="mb-4 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-200">
            <p className="font-semibold text-amber-300 mb-1">
              Location access is required to send SOS
            </p>
            <p className="text-xs text-amber-100/90 mb-3">
              {locationError ||
                "Please turn on device location and allow location permission for this website so your latitude and longitude can be sent."}
            </p>
            <button
              type="button"
              onClick={onRequestLocation}
              disabled={locating || sending}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs disabled:opacity-60 transition"
            >
              <Navigation className="w-3.5 h-3.5" />
              {locating ? "Requesting Location..." : "Enable & Allow Location"}
            </button>
          </div>
        )}

        <textarea
          placeholder="Describe your emergency..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full p-2 mb-4 rounded bg-gray-800 text-white"
        />
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={sending || locating}
            className="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-800 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={sending || locating}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 font-semibold"
          >
            {locating
              ? "Getting Location..."
              : sending
                ? "Sending..."
                : hasLocation
                  ? "Send SOS"
                  : "Allow Location & Send SOS"}
          </button>
        </div>
      </div>
    </div>
  );
};

// Report submission modal component
const ReportModal = ({
  open,
  onClose,
  onConfirm,
  sending,
  formData,
  setFormData,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-9999 w-[90%] max-w-md bg-[rgba(8,12,22,0.98)] border border-orange-500/40 rounded-xl p-6 shadow-[0_0_30px_rgba(234,88,12,0.3)] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-2 text-orange-400 mb-4">
          <Flag className="w-5 h-5" />
          <h4 className="text-lg font-semibold">Submit Report</h4>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-gray-300 text-sm mb-2">
              Report Title *
            </label>
            <input
              type="text"
              placeholder="Brief title of your report"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              disabled={sending}
              className="w-full bg-[rgba(2,16,42,0.8)] border border-[rgba(18,211,166,0.3)] rounded-lg px-3 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-[rgba(18,211,166,0.6)]"
            />
          </div>

          <div>
            <label className="block text-gray-300 text-sm mb-2">Category</label>
            <select
              value={formData.category}
              onChange={(e) =>
                setFormData({ ...formData, category: e.target.value })
              }
              disabled={sending}
              className="w-full bg-[rgba(2,16,42,0.8)] border border-[rgba(18,211,166,0.3)] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-[rgba(18,211,166,0.6)]"
            >
              <option value="general">General</option>
              <option value="safety">Safety Issue</option>
              <option value="harassment">Harassment</option>
              <option value="scam">Scam/Fraud</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-gray-300 text-sm mb-2">
              Description
            </label>
            <textarea
              placeholder="Describe your report in detail..."
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              disabled={sending}
              rows={4}
              className="w-full bg-[rgba(2,16,42,0.8)] border border-[rgba(18,211,166,0.3)] rounded-lg px-3 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-[rgba(18,211,166,0.6)] resize-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="px-4 py-2 rounded-lg bg-gray-700 hover:bg-gray-800 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={sending || !formData.title.trim()}
            className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 font-semibold"
          >
            {sending ? "Submitting..." : "Submit Report"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
