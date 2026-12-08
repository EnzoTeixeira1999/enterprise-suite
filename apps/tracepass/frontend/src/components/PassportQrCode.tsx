import { msg, t } from "../i18n";
import { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { getPassportShareUrl } from "../services/passportShare";

type PassportQrCodeProps = {
  passportId: string;
  productName: string;
  batchCode: string;
  example?: boolean;
  workspace?: boolean;
};


function PassportQrCode({
  passportId,
  productName,
  batchCode,
  example = false,
  workspace = false,
}: PassportQrCodeProps) {
  const qrContainerRef =
    useRef<HTMLDivElement | null>(null);

  const publicUrl = getPassportShareUrl(passportId);

  function downloadQrCode() {
    const qrCanvas =
      qrContainerRef.current?.querySelector("canvas");

    if (!qrCanvas) {
      return;
    }

    const padding = 32;

    const exportCanvas =
      document.createElement("canvas");

    exportCanvas.width =
      qrCanvas.width + padding * 2;

    exportCanvas.height =
      qrCanvas.height + padding * 2;

    const context =
      exportCanvas.getContext("2d");

    if (!context) {
      return;
    }

    context.fillStyle = "#ffffff";
    context.fillRect(
      0,
      0,
      exportCanvas.width,
      exportCanvas.height,
    );

    context.drawImage(
      qrCanvas,
      padding,
      padding,
    );

    const imageUrl =
      exportCanvas.toDataURL("image/png");

    const downloadLink =
      document.createElement("a");

    downloadLink.href = imageUrl;
    downloadLink.download =
      `tracepass-${batchCode.toLowerCase()}.png`;

    document.body.appendChild(downloadLink);
    downloadLink.click();
    downloadLink.remove();
  }

  return (
    <section className="passport-qr-section">
      <div className="passport-qr-content">
        <p>{t("ACESSO INSTANTÂNEO")}</p>

        <h2>
          {workspace ? t("Acesse o passaporte de teste") : example ? t("Compartilhe este exemplo") : t("Compartilhe o passaporte")}
        </h2>

        <span>
          {workspace ? t("Os registros de teste ficam neste navegador. Este endereço só encontra o lote onde ele foi cadastrado.") : example ? t("No site publicado, o QR Code abre este exemplo no navegador do celular.") : t("Baixe o QR Code para incluir na embalagem ou em um documento. Quem escanear abre este passaporte.")}
        </span>

        <div className="passport-qr-details">
          <div>
            <small>{t("PRODUTO")}</small>
            <strong>{productName}</strong>
          </div>

          <div>
            <small>{t("LOTE")}</small>
            <strong>{batchCode}</strong>
          </div>

          <div>
            <small>{t("ID PÚBLICO")}</small>
            <code>{passportId}</code>
          </div>
        </div>
      </div>

      <div className="passport-qr-card">
        <div
          className="passport-qr-code"
          ref={qrContainerRef}
        >
          <QRCodeCanvas
            value={publicUrl}
            size={210}
            level="H"
            bgColor="#ffffff"
            fgColor="#141014"
            title={msg`Passaporte digital do lote ${batchCode}`}
          />
        </div>

        <strong>
          {t("Escaneie para abrir")}</strong>

        <span>
          {example || workspace ? t("Passaporte demonstrativo do TracePass") : t("Documento público emitido pelo TracePass")}
        </span>

        <button
          type="button"
          onClick={downloadQrCode}
        >
          {t("Baixar QR Code")}</button>
      </div>
    </section>
  );
}

export default PassportQrCode;