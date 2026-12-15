#!/usr/bin/env python3
"""
VR Arcade Dual HTTP + HTTPS Server
- HTTP  on http://localhost:8010      (instant desktop play)
- HTTPS on https://<LAN-IP>:8443      (required by mobile browsers for Camera + Gyroscope + WebXR)
"""
import datetime
import ipaddress
import json
import mimetypes
import os
import socket
import ssl
import sys
import threading
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from qr_svg import make_qr_svg

ROOT = os.path.dirname(os.path.abspath(__file__))
HTTP_PORT = int(os.environ.get("VR_HTTP_PORT", "8010"))
HTTPS_PORT = int(os.environ.get("VR_HTTPS_PORT", "8443"))

mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("application/wasm", ".wasm")
mimetypes.add_type("application/octet-stream", ".task")


def get_lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(0.5)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        try:
            return socket.gethostbyname(socket.gethostname())
        except Exception:
            return "127.0.0.1"


LAN_IP = get_lan_ip()


def ensure_ssl_cert(cert_path: str, key_path: str, lan_ip: str) -> bool:
    """Generate a self-signed certificate valid for localhost + current LAN IP."""
    ip_stamp_path = os.path.join(ROOT, ".cert_ip")
    if os.path.exists(cert_path) and os.path.exists(key_path) and os.path.exists(ip_stamp_path):
        try:
            with open(ip_stamp_path, "r", encoding="utf-8") as f:
                if f.read().strip() == lan_ip:
                    return True
        except Exception:
            pass

    try:
        from cryptography import x509
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import rsa
        from cryptography.x509.oid import NameOID

        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        subject = issuer = x509.Name([
            x509.NameAttribute(NameOID.COMMON_NAME, "VR Arcade Local Server"),
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, "VR Arcade"),
        ])
        sans = [
            x509.DNSName("localhost"),
            x509.IPAddress(ipaddress.IPv4Address("127.0.0.1")),
        ]
        try:
            sans.append(x509.IPAddress(ipaddress.ip_address(lan_ip)))
        except Exception:
            pass

        now = datetime.datetime.now(datetime.timezone.utc)
        cert = (
            x509.CertificateBuilder()
            .subject_name(subject)
            .issuer_name(issuer)
            .public_key(key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(now - datetime.timedelta(days=1))
            .not_valid_after(now + datetime.timedelta(days=3650))
            .add_extension(x509.SubjectAlternativeName(sans), critical=False)
            .sign(key, hashes.SHA256())
        )
        with open(key_path, "wb") as f:
            f.write(
                key.private_bytes(
                    encoding=serialization.Encoding.PEM,
                    format=serialization.PrivateFormat.TraditionalOpenSSL,
                    encryption_algorithm=serialization.NoEncryption(),
                )
            )
        with open(cert_path, "wb") as f:
            f.write(cert.public_bytes(serialization.Encoding.PEM))
        with open(ip_stamp_path, "w", encoding="utf-8") as f:
            f.write(lan_ip)
        return True
    except Exception as exc:
        print(f"[WARN] Could not generate HTTPS cert ({exc}); running HTTP only.")
        return False


class VRArcadeHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, fmt, *args):
        # Keep console clean while still surfacing errors
        if len(args) >= 2 and str(args[1]).startswith(("4", "5")):
            super().log_message(fmt, *args)

    def end_headers(self):
        # Cache heavy static ML/3D runtime assets so switching across 12 games is instant on mobile
        if self.path.startswith("/lib/"):
            self.send_header("Cache-Control", "public, max-age=86400")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/info":
            payload = json.dumps({
                "lanIp": LAN_IP,
                "httpPort": HTTP_PORT,
                "httpsPort": HTTPS_PORT,
                "httpUrl": f"http://localhost:{HTTP_PORT}",
                "httpsUrl": f"https://{LAN_IP}:{HTTPS_PORT}",
            }).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return
        if parsed.path == "/api/qr.svg":
            qs = urllib.parse.parse_qs(parsed.query)
            target = qs.get("url", [f"https://{LAN_IP}:{HTTPS_PORT}"])[0]
            svg = make_qr_svg(target).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "image/svg+xml; charset=utf-8")
            self.send_header("Content-Length", str(len(svg)))
            self.end_headers()
            self.wfile.write(svg)
            return
        super().do_GET()


def main():
    os.chdir(ROOT)
    http_srv = ThreadingHTTPServer(("0.0.0.0", HTTP_PORT), VRArcadeHandler)
    t_http = threading.Thread(target=http_srv.serve_forever, daemon=True)
    t_http.start()

    cert_path = os.path.join(ROOT, ".cert.pem")
    key_path = os.path.join(ROOT, ".key.pem")
    https_ok = ensure_ssl_cert(cert_path, key_path, LAN_IP)
    https_srv = None
    if https_ok:
        try:
            https_srv = ThreadingHTTPServer(("0.0.0.0", HTTPS_PORT), VRArcadeHandler)
            ssl_ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            ssl_ctx.load_cert_chain(certfile=cert_path, keyfile=key_path)
            https_srv.socket = ssl_ctx.wrap_socket(https_srv.socket, server_side=True)
            t_https = threading.Thread(target=https_srv.serve_forever, daemon=True)
            t_https.start()
        except Exception as exc:
            print(f"[WARN] HTTPS server failed to bind port {HTTPS_PORT}: {exc}")
            https_srv = None

    print("=" * 66)
    print("  VR ARCADE - 12 SMARTPHONE VR + HAND-TRACKING GAMES")
    print("=" * 66)
    print(f"  PC / Desktop URL :  http://localhost:{HTTP_PORT}")
    if https_srv:
        print(f"  Smartphone VR URL:  https://{LAN_IP}:{HTTPS_PORT}")
        print("  (On phone: connect to same Wi-Fi, open the HTTPS link above,")
        print("   tap 'Advanced -> Proceed' once so Camera & Gyroscope unlock!)")
    print("=" * 66)
    sys.stdout.flush()

    try:
        t_http.join()
    except KeyboardInterrupt:
        print("\nShutting down VR Arcade server...")
        http_srv.shutdown()
        if https_srv:
            https_srv.shutdown()


if __name__ == "__main__":
    main()
