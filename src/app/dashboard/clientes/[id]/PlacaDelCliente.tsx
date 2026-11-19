"use client";

import Link from "next/link";
import { useState } from "react";

import { EditQrForm } from "../../qr/[id]/EditQrForm";
import { QuitarPlacaBoton } from "../Formularios";
import { EstadisticasPlaca } from "./EstadisticasPlaca";

/** Una placa en la ficha del cliente, con su configuración a mano. */
export function PlacaDelCliente({
  clienteId,
  placa,
  numero,
}: {
  clienteId: number;
  placa: { id: number; label: string | null; destination_url: string; total_scans: number };
  numero: string;
}) {
  const [abierto, setAbierto] = useState<"editar" | "estadisticas" | null>(null);
  const alternar = (que: "editar" | "estadisticas") => setAbierto((actual) => (actual === que ? null : que));

  return (
    <li className="border-t py-3" style={{ borderColor: "var(--line)" }}>
      {/* En el celular, los datos ocupan todo el ancho y los botones van
          abajo: al lado se apretaba el texto hasta no leerse. */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="w-full min-w-0 sm:w-auto sm:flex-1">
          <p className="text-sm">
            <Link
              href={`/dashboard/qr/${placa.id}`}
              className="numero-placa font-mono font-semibold no-underline hover:underline"
            >
              {numero}
            </Link>
            <span className="text-ink-1"> · {placa.label ?? <span className="text-ink-3">sin etiqueta</span>}</span>
          </p>
          <p className="truncate text-xs text-ink-2" title={placa.destination_url}>
            {placa.destination_url}
          </p>
          <p className="text-xs text-ink-3">
            {Number(placa.total_scans) === 1 ? "1 escaneo" : `${placa.total_scans} escaneos`}
          </p>
        </div>
        <div className="flex w-full items-start gap-1 sm:w-auto">
          <button
            type="button"
            className={`${abierto === "editar" ? "btn btn-primary" : "btn btn-secondary"} flex-1 text-xs sm:flex-none`}
            aria-expanded={abierto === "editar"}
            onClick={() => alternar("editar")}
          >
            Editar
          </button>
          <button
            type="button"
            className={abierto === "estadisticas" ? "btn btn-primary text-xs" : "btn btn-ghost text-xs"}
            aria-expanded={abierto === "estadisticas"}
            onClick={() => alternar("estadisticas")}
          >
            Estadísticas
          </button>
          <QuitarPlacaBoton clienteId={clienteId} qrId={placa.id} numero={numero} />
        </div>
      </div>
      {abierto ? (
        <div className="mt-3 rounded-lg p-3 sm:p-4" style={{ background: "var(--surface-2)" }}>
          {abierto === "editar" ? (
            <EditQrForm id={placa.id} label={placa.label} destinationUrl={placa.destination_url} compacto />
          ) : (
            <EstadisticasPlaca qrId={placa.id} />
          )}
        </div>
      ) : null}
    </li>
  );
}
