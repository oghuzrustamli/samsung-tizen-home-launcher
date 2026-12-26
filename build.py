#!/usr/bin/env python3
"""Package and sign the launcher as a Tizen .wgt, without Tizen Studio.

  build.py verify FILE.wgt     check every hash and both signatures of a package
  build.py build CERTS_DIR [APP_DIR [OUT.wgt]]   default: app/ -> build/TvHome.wgt

CERTS_DIR is the `certificates` folder of the official Tizen certificate-generator.
Its CA key and distributor key are public SDK test keys (the passwords below too).
Our own author key is made once in .signing/ and must be kept: the TV only accepts
updates of an installed app when they carry the same author.
"""
import base64, datetime, hashlib, pathlib, sys, zipfile
from urllib.parse import quote, unquote
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization as ser
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID
from lxml import etree

HERE = pathlib.Path(__file__).resolve().parent
NS = "{http://www.w3.org/2000/09/xmldsig#}"
CA_PASSWORD = b"tizencertificatefordevelopercaroqkfwk"
# Partner level: with the public one the TV does not start our service at power-on.
DISTRIBUTOR = "distributor/tizen-distributor-signer.p12"
DISTRIBUTOR_PASSWORD = b"tizenpkcs12passfordsigner"


def b64(data):
    s = base64.b64encode(data).decode()
    return "\n".join(s[i:i + 76] for i in range(0, len(s), 76))


def sha(data):
    return hashlib.sha512(data).digest()


def canonical(xml, tag):
    """Canonical form of one block. Signature files are already written canonically, so
    only the namespace inherited from <Signature> has to be added. (libxml2's own
    subtree C14N puts a wrong xmlns="" on the children.)"""
    start, end = xml.index(b"<" + tag), xml.index(b"</" + tag + b">") + len(tag) + 3
    return xml[start:end].replace(b"<" + tag, b"<" + tag + b' xmlns="http://www.w3.org/2000/09/xmldsig#"', 1)


def prop_xml(sig_id, role):
    d = "http://www.w3.org/ns/widgets-digsig#"
    p = f'<SignatureProperty Id="%s" Target="#{sig_id}">%s</SignatureProperty>'
    return ('<Object Id="prop"><SignatureProperties xmlns:dsp="http://www.w3.org/2009/xmldsig-properties">'
            + p % ("profile", f'<dsp:Profile URI="{d}profile"></dsp:Profile>')
            + p % ("role", f'<dsp:Role URI="{d}role-{role}"></dsp:Role>')
            + p % ("identifier", "<dsp:Identifier></dsp:Identifier>")
            + "</SignatureProperties></Object>")


def signature(sig_id, role, files, key, certs):
    alg = "http://www.w3.org/2001/04/xmlenc#sha512"
    prop = prop_xml(sig_id, role)
    head = f'<Signature xmlns="http://www.w3.org/2000/09/xmldsig#" Id="{sig_id}">\n'

    def ref(uri, digest, transform=""):
        return (f'<Reference URI="{uri}">\n{transform}<DigestMethod Algorithm="{alg}"></DigestMethod>\n'
                f"<DigestValue>{b64(digest)}</DigestValue>\n</Reference>\n")

    refs = "".join(ref(quote(n, safe=""), sha(d)) for n, d in sorted(files.items()))
    refs += ref("#prop", sha(canonical(prop.encode(), b"Object")),
                '<Transforms>\n<Transform Algorithm="http://www.w3.org/2006/12/xml-c14n11"></Transform>\n</Transforms>\n')
    info = ('<SignedInfo>\n<CanonicalizationMethod Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"></CanonicalizationMethod>\n'
            '<SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha512"></SignatureMethod>\n'
            + refs + "</SignedInfo>")
    value = key.sign(canonical(info.encode(), b"SignedInfo"), padding.PKCS1v15(), hashes.SHA512())
    x = "".join(f"<X509Certificate>\n{b64(c.public_bytes(ser.Encoding.DER))}\n</X509Certificate>\n" for c in certs)
    return (f"{head}{info}\n<SignatureValue>\n{b64(value)}\n</SignatureValue>\n"
            f"<KeyInfo>\n<X509Data>\n{x}</X509Data>\n</KeyInfo>\n{prop}\n</Signature>").encode()


def verify(path):
    z = zipfile.ZipFile(path)
    files = {n: z.read(n) for n in z.namelist() if not n.endswith("/")}
    for name in ("author-signature.xml", "signature1.xml"):
        root = etree.fromstring(files[name])
        info = root.find(NS + "SignedInfo")
        seen = set()
        for r in info.findall(NS + "Reference"):
            uri = r.get("URI")
            data = canonical(files[name], b"Object") if uri == "#prop" else files[unquote(uri)]
            assert base64.b64decode(r.findtext(NS + "DigestValue")) == sha(data), f"{name}: wrong hash for {uri}"
            seen.add(unquote(uri))
        missing = set(files) - seen - {"signature1.xml"} - ({"author-signature.xml"} if name[0] == "a" else set())
        assert not missing, f"{name}: not covered: {missing}"
        certs = [x509.load_der_x509_certificate(base64.b64decode(c.text)) for c in root.iter(NS + "X509Certificate")]
        certs[0].public_key().verify(base64.b64decode(root.findtext(NS + "SignatureValue")), canonical(files[name], b"SignedInfo"),
                                     padding.PKCS1v15(), hashes.SHA512())
        for child, parent in zip(certs, certs[1:]):
            assert child.issuer == parent.subject  # SHA-1 chain: the library cannot check more
        print(f"{name}: OK, {len(seen)} entries, {certs[0].subject.rfc4514_string()}")


def author(certs_dir):
    ca = x509.load_pem_x509_certificate((certs_dir / "developer/tizen-developer-ca.cer").read_bytes())
    folder = HERE / ".signing"
    key_file, cert_file = folder / "author.key", folder / "author.pem"
    if not key_file.exists():
        ca_key = ser.load_pem_private_key(
            (certs_dir / "developer/tizen-developer-ca-privatekey.pem").read_bytes(), CA_PASSWORD)
        key = rsa.generate_private_key(65537, 2048)
        now = datetime.datetime.now(datetime.timezone.utc)
        cert = (x509.CertificateBuilder()
                .subject_name(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "TvHome")]))
                .issuer_name(ca.subject).public_key(key.public_key())
                .serial_number(x509.random_serial_number())
                .not_valid_before(now - datetime.timedelta(days=1)).not_valid_after(ca.not_valid_after_utc)
                .add_extension(x509.BasicConstraints(False, None), True)
                .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.CODE_SIGNING]), False)
                .sign(ca_key, hashes.SHA512()))
        folder.mkdir(mode=0o700, exist_ok=True)
        key_file.touch(mode=0o600)
        key_file.write_bytes(key.private_bytes(ser.Encoding.PEM, ser.PrivateFormat.PKCS8, ser.NoEncryption()))
        cert_file.write_bytes(cert.public_bytes(ser.Encoding.PEM))
    return (ser.load_pem_private_key(key_file.read_bytes(), None),
            [x509.load_pem_x509_certificate(cert_file.read_bytes()), ca])


def build(certs_dir, app=HERE / "app", out=HERE / "build/TvHome.wgt"):
    files = {p.relative_to(app).as_posix(): p.read_bytes()
             for p in app.rglob("*") if p.is_file() and not p.name.startswith(".")}
    key, chain = author(certs_dir)
    files["author-signature.xml"] = signature("AuthorSignature", "author", files, key, chain)
    d = pkcs12.load_pkcs12((certs_dir / DISTRIBUTOR).read_bytes(), DISTRIBUTOR_PASSWORD)
    files["signature1.xml"] = signature("DistributorSignature", "distributor", files, d.key,
                                        [d.cert.certificate] + [c.certificate for c in d.additional_certs])
    out.parent.mkdir(exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for n, data in files.items():
            z.writestr(n, data)
    verify(out)
    print(out, out.stat().st_size, "bytes")


if __name__ == "__main__":
    {"verify": verify, "build": build}[sys.argv[1]](*map(pathlib.Path, sys.argv[2:]))
