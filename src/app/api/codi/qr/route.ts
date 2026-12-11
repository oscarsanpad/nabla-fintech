// POST /api/codi/qr — crea un cobro CoDi de PRUEBA por $0.01 MXN.
// El navegador llama a esta ruta; esta ruta (en el servidor) llama a pey.
import { createCodiQr, PeyApiError } from "@/lib/pey/client";

// Monto fijo en el servidor: el navegador NO puede cambiarlo.
// (Cuenta pre-autorizada de pruebas: solo pagos de $0.01.)
const TEST_AMOUNT_MXN = 0.01;

// 15 minutos. Un QR CoDi puede pagarse más de una vez mientras no expire,
// así que conviene que caduque. El mínimo permitido por pey es 360 s.
const QR_EXPIRATION_SECONDS = 900;

export async function POST() {
  try {
    const qr = await createCodiQr({
      amount: TEST_AMOUNT_MXN,
      concept: "Nabla Pay - cobro de prueba", // máx. 40 caracteres
      expiration: QR_EXPIRATION_SECONDS,
    });

    console.log("[codi/qr] cobro creado", { id: qr.id, amount: TEST_AMOUNT_MXN });

    return Response.json(
      {
        id: qr.id,
        qrString: qr.qrString,
        amount: TEST_AMOUNT_MXN,
        expiresInSeconds: QR_EXPIRATION_SECONDS,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof PeyApiError) {
      console.error("[codi/qr] pey rechazó la petición", {
        status: error.status,
        type: error.type,
        requestId: error.requestId,
        message: error.message,
      });
      return Response.json(
        { error: error.message, type: error.type, requestId: error.requestId },
        { status: 502 },
      );
    }

    console.error("[codi/qr] error inesperado", error);
    return Response.json(
      { error: "No se pudo crear el cobro. Revisa los logs del servidor." },
      { status: 500 },
    );
  }
}
