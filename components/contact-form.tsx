"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Mail, Send } from "lucide-react";

const CORREO_CONTACTO = "contacto@easycontab.com";

const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-[#c9dbee] bg-white/80 px-3.5 text-sm text-[#0b2350] shadow-xs placeholder:text-[#8ba0bd] outline-none transition-colors focus:border-[#02a7b8] focus:ring-2 focus:ring-[#02a7b8]/20";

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
          <p className="text-sm font-semibold text-[#012257]">Escríbenos</p>
          <p className="mt-0.5 text-[11px] text-[#526a8f]">
            Completa el formulario y te responderemos.
          </p>
        </div>
        <a
          href={`mailto:${CORREO_CONTACTO}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#d9e7f5] bg-white/75 px-3 py-1.5 text-[11px] font-medium text-[#005ace] transition-colors hover:border-[#02a7b8]"
        >
          <Mail className="size-3.5" />
          {CORREO_CONTACTO}
        </a>
      </div>

      <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-xs font-medium text-[#0b2350]">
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
        <label className="flex flex-col gap-1.5 text-xs font-medium text-[#0b2350]">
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
        <label className="flex flex-col gap-1.5 text-xs font-medium text-[#0b2350] sm:col-span-2">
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
        <label className="flex flex-col gap-1.5 text-xs font-medium text-[#0b2350] sm:col-span-2">
          Mensaje
          <textarea
            name="mensaje"
            required
            rows={4}
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            placeholder="¿En qué podemos ayudarte?"
            className="min-h-28 w-full resize-y rounded-xl border border-[#c9dbee] bg-white/80 px-3.5 py-3 text-sm text-[#0b2350] shadow-xs placeholder:text-[#8ba0bd] outline-none transition-colors focus:border-[#02a7b8] focus:ring-2 focus:ring-[#02a7b8]/20"
          />
        </label>
      </div>

      {enviado && (
        <p
          role="status"
          className="mt-4 flex items-start gap-2 rounded-xl border border-[#0f9f8a]/30 bg-[#0f9f8a]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#0b7a69]"
        >
          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
          Se abrió tu cliente de correo con el mensaje listo para enviar a{" "}
          {CORREO_CONTACTO}.
        </p>
      )}

      <button
        type="submit"
        className="site-btn-primary mt-5 h-11 w-full text-sm"
      >
        <Send className="size-4" />
        Enviar mensaje
      </button>
    </form>
  );
}
