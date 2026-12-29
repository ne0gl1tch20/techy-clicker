package com.ne0gl1tch.techyclicker;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.BufferedWriter;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

@CapacitorPlugin(name = "NearbyWifi")
public class NearbyWifiPlugin extends Plugin {
    private static final String SERVICE_TYPE = "_techyclicker._tcp.";
    private final ExecutorService io = Executors.newCachedThreadPool();
    private final ConcurrentHashMap<String, JSObject> nearby = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Socket> pendingSignals = new ConcurrentHashMap<>();
    private NsdManager nsd;
    private ServerSocket server;
    private NsdManager.RegistrationListener registration;
    private NsdManager.DiscoveryListener discovery;
    private volatile boolean stopped = true;

    private NsdManager manager() {
        if (nsd == null) nsd = (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
        if (nsd == null) throw new IllegalStateException("Android local network discovery is unavailable.");
        return nsd;
    }

    @PluginMethod
    public synchronized void startPresence(PluginCall call) {
        if (server != null && !server.isClosed()) {
            call.resolve(new JSObject().put("advertising", true).put("port", server.getLocalPort()));
            return;
        }
        try {
            server = new ServerSocket(0);
            server.setSoTimeout(500);
            stopped = false;
            final int port = server.getLocalPort();
            io.execute(() -> acceptSignals(server));
            NsdServiceInfo info = new NsdServiceInfo();
            info.setServiceName("TechyClicker-" + UUID.randomUUID().toString().substring(0, 8));
            info.setServiceType(SERVICE_TYPE);
            info.setPort(port);
            registration = new NsdManager.RegistrationListener() {
                @Override public void onServiceRegistered(NsdServiceInfo service) {
                    call.resolve(new JSObject().put("advertising", true).put("port", port));
                    notifyListeners("wifiPresenceStarted", new JSObject().put("port", port));
                }
                @Override public void onRegistrationFailed(NsdServiceInfo service, int errorCode) {
                    call.reject("Could not advertise this device on the local Wi-Fi network (NSD " + errorCode + ").");
                    stopPresenceInternal();
                }
                @Override public void onServiceUnregistered(NsdServiceInfo service) {}
                @Override public void onUnregistrationFailed(NsdServiceInfo service, int errorCode) {
                    notifyListeners("wifiDiscoveryError", new JSObject().put("message", "Could not stop Wi-Fi discovery cleanly."));
                }
            };
            manager().registerService(info, NsdManager.PROTOCOL_DNS_SD, registration);
        } catch (Exception error) {
            stopPresenceInternal();
            call.reject("Could not start nearby Wi-Fi discovery.", error);
        }
    }

    private void acceptSignals(ServerSocket listener) {
        while (!stopped && listener != null && !listener.isClosed()) {
            try {
                Socket socket = listener.accept();
                socket.setSoTimeout(15000);
                io.execute(() -> readSignalOffer(socket));
            } catch (java.net.SocketTimeoutException ignored) {
            } catch (Exception error) {
                if (!stopped) notifyListeners("wifiDiscoveryError", new JSObject().put("message", "A nearby Wi-Fi connection could not be accepted."));
            }
        }
    }

    private String readBoundedLine(BufferedReader reader, int maximum) throws Exception {
        StringBuilder line = new StringBuilder();
        int value;
        while ((value = reader.read()) != -1 && value != '\n') {
            if (line.length() >= maximum) throw new IllegalArgumentException("Signaling message is too large.");
            if (value != '\r') line.append((char) value);
        }
        return value == -1 && line.length() == 0 ? null : line.toString();
    }

    private void readSignalOffer(Socket socket) {
        try {
            BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
            String line = readBoundedLine(reader, 220000);
            if (line == null) { socket.close(); return; }
            JSONObject packet = new JSONObject(line);
            String offer = packet.optString("offer", "");
            if (offer.isEmpty() || offer.length() > 200000) { socket.close(); return; }
            if (pendingSignals.size() >= 1) { socket.close(); return; }
            String requestId = UUID.randomUUID().toString();
            pendingSignals.put(requestId, socket);
            io.execute(() -> {
                try { Thread.sleep(120000); } catch (InterruptedException ignored) { Thread.currentThread().interrupt(); }
                Socket expired = pendingSignals.remove(requestId);
                if (expired != null) try { expired.close(); } catch (Exception ignored) {}
            });
            notifyListeners("wifiSignalOffer", new JSObject()
                .put("requestId", requestId)
                .put("offer", offer)
                .put("peerAddress", socket.getInetAddress().getHostAddress()));
        } catch (Exception error) {
            try { socket.close(); } catch (Exception ignored) {}
        }
    }

    @PluginMethod
    public synchronized void startDiscovery(PluginCall call) {
        if (discovery != null) {
            call.resolve(new JSObject().put("scanning", true).put("devices", deviceArray()));
            return;
        }
        try {
            nearby.clear();
            discovery = new NsdManager.DiscoveryListener() {
                @Override public void onDiscoveryStarted(String serviceType) {
                    call.resolve(new JSObject().put("scanning", true).put("devices", deviceArray()));
                }
                @Override public void onServiceFound(NsdServiceInfo service) {
                    if (SERVICE_TYPE.equals(service.getServiceType())) {
                        try { manager().resolveService(service, new NsdManager.ResolveListener() {
                            @Override public void onResolveFailed(NsdServiceInfo failed, int errorCode) {
                                notifyListeners("wifiDiscoveryError", new JSObject().put("code", errorCode));
                            }
                            @Override public void onServiceResolved(NsdServiceInfo resolved) {
                                InetAddress host = resolved.getHost();
                                if (host == null) return;
                                String address = host.getHostAddress();
                                int port = resolved.getPort();
                                JSObject item = new JSObject()
                                    .put("id", address + ":" + port)
                                    .put("host", address)
                                    .put("port", port)
                                    .put("name", resolved.getServiceName())
                                    .put("transport", "wifi");
                                nearby.put(address + ":" + port, item);
                                notifyListeners("wifiDevicesUpdated", new JSObject().put("devices", deviceArray()));
                            }
                        }); } catch (Exception error) {
                            notifyListeners("wifiDiscoveryError", new JSObject().put("message", "Could not resolve a nearby device."));
                        }
                    }
                }
                @Override public void onServiceLost(NsdServiceInfo service) {
                    nearby.entrySet().removeIf(entry -> entry.getValue().optString("name").equals(service.getServiceName()));
                    notifyListeners("wifiDevicesUpdated", new JSObject().put("devices", deviceArray()));
                }
                @Override public void onDiscoveryStopped(String serviceType) {}
                @Override public void onStartDiscoveryFailed(String serviceType, int errorCode) {
                    discovery = null;
                    call.reject("Could not search the local Wi-Fi network (NSD " + errorCode + ").");
                }
                @Override public void onStopDiscoveryFailed(String serviceType, int errorCode) {
                    discovery = null;
                    notifyListeners("wifiDiscoveryError", new JSObject().put("code", errorCode));
                }
            };
            manager().discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, discovery);
        } catch (Exception error) {
            discovery = null;
            call.reject("Could not start nearby Wi-Fi discovery.", error);
        }
    }

    private JSArray deviceArray() {
        JSArray result = new JSArray();
        for (JSObject item : nearby.values()) result.put(item);
        return result;
    }

    @PluginMethod
    public synchronized void exchangeSignal(PluginCall call) {
        String host = call.getString("host", "");
        Integer port = call.getInt("port");
        String offer = call.getString("offer", "");
        if (host.isEmpty() || port == null || port < 1 || port > 65535 || offer.isEmpty() || offer.length() > 200000) {
            call.reject("The nearby Wi-Fi device or connection offer is invalid.");
            return;
        }
        io.execute(() -> {
            try (Socket socket = new Socket()) {
                socket.connect(new java.net.InetSocketAddress(host, port), 10000);
                socket.setSoTimeout(30000);
                BufferedWriter writer = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8));
                writer.write(new JSONObject().put("offer", offer).toString());
                writer.write("\n");
                writer.flush();
                BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
                String line = readBoundedLine(reader, 220000);
                if (line == null) throw new IllegalStateException("The receiving device returned an invalid connection response.");
                String answer = new JSONObject(line).optString("answer", "");
                if (answer.isEmpty() || answer.length() > 200000) throw new IllegalStateException("The receiving device did not provide a valid connection answer.");
                call.resolve(new JSObject().put("answer", answer));
            } catch (Exception error) {
                call.reject("Could not exchange the Wi-Fi connection details with the selected device.", error);
            }
        });
    }

    @PluginMethod
    public synchronized void respondSignal(PluginCall call) {
        String requestId = call.getString("requestId", "");
        String answer = call.getString("answer", "");
        if (requestId.isEmpty() || requestId.length() > 64 || answer.isEmpty() || answer.length() > 200000) {
            call.reject("The Wi-Fi connection response is invalid.");
            return;
        }
        Socket socket = pendingSignals.remove(requestId);
        if (socket == null) { call.reject("The sending device is no longer waiting for a response."); return; }
        io.execute(() -> {
            try (Socket active = socket) {
                BufferedWriter writer = new BufferedWriter(new OutputStreamWriter(active.getOutputStream(), StandardCharsets.UTF_8));
                writer.write(new JSONObject().put("answer", answer).toString());
                writer.write("\n");
                writer.flush();
                call.resolve(new JSObject().put("sent", true));
            } catch (Exception error) {
                call.reject("Could not return the Wi-Fi connection response.", error);
            }
        });
    }

    @PluginMethod
    public synchronized void stopDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        call.resolve(new JSObject().put("scanning", false));
    }

    private synchronized void stopDiscoveryInternal() {
        if (nsd != null && discovery != null) {
            try { nsd.stopServiceDiscovery(discovery); } catch (Exception ignored) {}
        }
        discovery = null;
        nearby.clear();
    }

    @PluginMethod
    public synchronized void stopPresence(PluginCall call) {
        stopPresenceInternal();
        call.resolve(new JSObject().put("advertising", false));
    }

    private synchronized void stopPresenceInternal() {
        stopped = true;
        if (nsd != null && registration != null) {
            try { nsd.unregisterService(registration); } catch (Exception ignored) {}
        }
        registration = null;
        if (server != null) {
            try { server.close(); } catch (Exception ignored) {}
        }
        server = null;
        for (Socket socket : pendingSignals.values()) {
            try { socket.close(); } catch (Exception ignored) {}
        }
        pendingSignals.clear();
    }

    @Override
    protected void handleOnDestroy() {
        stopDiscoveryInternal();
        stopPresenceInternal();
        io.shutdownNow();
        super.handleOnDestroy();
    }
}
