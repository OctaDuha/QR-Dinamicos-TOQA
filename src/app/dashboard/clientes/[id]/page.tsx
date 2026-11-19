import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AVISO_MIGRACION_CLIENTES, faltaMigracionClientes, mostrarTelefono, type Cliente } from "@/lib/clientes";
import { fechaArgentina, rangoPorDefecto } from "@/lib/estadisticas";
import { formatQrCode, parseQrId } from "@/lib/qr";
import { sesionActual } from "@/lib/roles";
import type { QrCodeWithStats } from "@/lib/types";
import { configWhatsapp } from "@/lib/whatsapp";

import { AgregarPlacasForm, BorrarClienteForm, ClienteForm } from "../Formularios";
import { PlacaDelCliente } from "./PlacaDelCliente";
import { ReporteCliente } from "./ReporteCliente";

export const dynamic = "force-dynamic";

export default async function ClientePage({ params }: { params: Promise<{ id: string }> }) {
  const id = parseQrId((await params).id);
  if (id === null) notFound();

  const sesion = await sesionActual();
  if (!sesion) redirect("/login");

  const [{ data: cliente, error }, { data: telefonos }, { data: placasData }] = await Promise.all([
    sesion.supabase.from("clientes").select("id, nombre, contacto, notas, creado_en").eq("id", id).maybeSingle<Cliente>(),
    sesion.supabase.from("cliente_telefonos").select("telefono").eq("cliente_id", id).order("telefono"),
    sesion.supabase
      .from("qr_codes_with_stats")
      .select("*")
      .eq("cliente_id", id)
      .order("id", { ascending: true })
      .limit(1000),
  ]);

  if (error) {
    return (
      <div className="card p-5 text-sm" style={{ color: "var(--danger)" }}>
        {faltaMigracionClientes(error) ? AVISO_MIGRACION_CLIENTES : `No pude leer el cliente: ${error.message}`}
      </div>
    );
  }
  if (!cliente) notFound();

  const placas = (placasData ?? []) as QrCodeWithStats[];
  const escaneos = placas.reduce((total, placa) => total + Number(placa.total_scans), 0);
  const ultimos30 = rangoPorDefecto(fechaArgentina(new Date()));
  const numeroBot = configWhatsapp().numero;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/dashboard/clientes" className="text-sm text-ink-2 hover:underline">
          ← Clientes
        </Link>
        <h1 className="mt-2 text-xl font-semibold tracking-tight">{cliente.nombre}</h1>
        <p className="mt-1 text-sm text-ink-2">
          {placas.length === 1 ? "1 placa" : `${placas.length} placas`} ·{" "}
          {escaneos === 1 ? "1 escaneo en total" : `${escaneos} escaneos en total`}
        </p>
      </div>

      {/* En el celular: los datos del cliente, sus placas y recién al final la
          zona peligrosa. En la computadora, datos y zona peligrosa a la
          izquierda y las placas a la derecha, como siempre. */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[360px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:items-start">
        <div className="flex flex-col gap-5 lg:col-start-1 lg:row-start-1">
          <div className="card p-5">
            <ClienteForm
              cliente={{
                ...cliente,
                telefonos: (telefonos ?? []).map((t) => mostrarTelefono(t.telefono as string)),
              }}
            />
          </div>
          {numeroBot && (telefonos ?? []).length === 0 ? (
            <div className="card p-5">
              <p className="label">Bot de WhatsApp</p>
              <p className="text-sm" style={{ color: "var(--danger)" }}>
                Cargale arriba su WhatsApp: el bot reconoce a cada cliente por su número, y sin él no le va a
                mostrar sus estadísticas.
              </p>
            </div>
          ) : null}
        </div>

        <div className="card p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <h2 className="text-sm font-semibold">Placas</h2>
          {placas.length > 0 ? (
            <ReporteCliente clienteId={cliente.id} desde={ultimos30.desde} hasta={ultimos30.hasta} />
          ) : null}
          <div className="mt-3">
            <AgregarPlacasForm clienteId={cliente.id} />
          </div>
          {placas.length === 0 ? (
            <p className="mt-5 text-sm text-ink-3">Todavía no tiene placas. Agregalas por número arriba.</p>
          ) : (
            <ul className="mt-5">
              {placas.map((placa) => (
                <PlacaDelCliente
                  key={placa.id}
                  clienteId={cliente.id}
                  placa={placa}
                  numero={formatQrCode(placa.id)}
                />
              ))}
            </ul>
          )}
        </div>

        {sesion.rol === "dueno" ? (
          <div className="card p-5 lg:col-start-1 lg:row-start-2">
            <p className="label">Zona peligrosa</p>
            <BorrarClienteForm id={cliente.id} nombre={cliente.nombre} placas={placas.length} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
