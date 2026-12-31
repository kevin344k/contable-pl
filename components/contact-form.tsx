"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Mail, Send } from "lucide-react";

const CORREO_CONTACTO = "contacto@easycontab.com";

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-[#f5b400]/55 focus:ring-2 focus:ring-[#f5b400]/15";

/** Formulario de contacto de la web pública; abre el correo hacia contacto@easycontab.com. */
export function ContactForm() {
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [enviado, setEnviado] = useState(false);

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const asunto = encodeURIComponent(`Contacto EasyContab — ${nombre.trim()}`);
    const cuerpo = encodeURIComponent(
      [
        `Nombre: ${nombre.trim()}`,
        `Correo: ${correo.trim()}`,
        telefono.trim() ? `Teléfono: ${telefono.trim()}` : null,
        "",
        mensaje.trim(),
      ]
        .filter((linea) => linea !== null)
        .join("\n"),
    );
    window.location.href = `mailto:${CORREO_CONTACTO}?subject=${asunto}&body=${cuerpo}`;
    setEnviado(true);
  }

  return (
    <form onSubmit={enviar} className="site-glass rounded-[2rem] p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-white">Escríbenos</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Completa el formulario y te responderemos.
          </p>
        </div>
        <a
          href={`mailto:${CORREO_CONTACTO}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-[#f8d47a] transition-colors hover:border-[#f5b400]/45"
        >
          <Mail className="size-3.5" />
          {CORREO_CONTACTO}
        </a>
      </div>

      <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-xs text-slate-300">
          Nombre
          <input
            type="text"
            name="nombre"
            required
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Tu nombre"
            autoComplete="name"
            className={INPUT_CLASS}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-xs text-slate-300">
          Correo electrónico
          <input
            type="email"
            name="correo"
            required
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder="tu@correo.com"
            autoComplete="email"
            className={INPUT_CLASS}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-xs text-slate-300 sm:col-span-2">
          Teléfono (opcional)
          <input
            type="tel"
            name="telefono"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            placeholder="099 000 0000"
            autoComplete="tel"
            className={INPUT_CLASS}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-xs text-slate-300 sm:col-span-2">
          Mensaje
          <textarea
            name="mensaje"
            required
            rows={4}
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            placeholder="¿En qué podemos ayudarte?"
            className="min-h-28 w-full resize-y rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-[#f5b400]/55 focus:ring-2 focus:ring-[#f5b400]/15"
          />
        </label>
      </div>

      {enviado && (
        <p
          role="status"
          className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-300/25 bg-emerald-400/10 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
          Se abrió tu cliente de correo con el mensaje listo para enviar a{" "}
          {CORREO_CONTACTO}.
        </p>
      )}

      <button type="submit" className="site-btn-gold mt-5 h-11 w-full text-sm">
        <Send className="size-4" />
        Enviar mensaje
      </button>
    </form>
  );
}
