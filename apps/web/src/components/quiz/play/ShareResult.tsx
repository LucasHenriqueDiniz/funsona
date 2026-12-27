import { useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/Icon";
import { hasShareSheet, openShareSheet, whatsappLink, type SharedResult } from "@/lib/share-result";
import { say } from "@/lib/say";

/** "Compartilhar" opens the phone's own sheet with the picture. On a computer it opens the picture and three ways to
 *  send it. */
export default function ShareResult({ text, url, makeImage }: Pick<SharedResult, "text" | "url"> & { makeImage: () => Promise<File | null> }) {
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>();
  const [copied, setCopied] = useState<"yes" | "refused" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  // Drawn before anybody asks: a share sheet only opens straight from the tap, with the picture already there.
  const make = useRef(makeImage);
  useEffect(() => {
    let left = false;
    let address: string | undefined;
    void make.current().then((file) => {
      if (left || !file) return;
      address = URL.createObjectURL(file);
      setImage(file);
      setPreview(address);
    });
    return () => {
      left = true;
      if (address) URL.revokeObjectURL(address);
    };
  }, []);

  async function share() {
    if (hasShareSheet()) {
      try {
        await openShareSheet({ text, url, image });
        return;
      } catch {
        // The device refused: the buttons below still work.
      }
    }
    dialog.current?.showModal();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setCopied("yes");
      setTimeout(() => setCopied(null), 2500);
    } catch {
      // The browser inside another app may not let a page copy.
      setCopied("refused");
    }
  }

  return (
    <>
      <button type="button" onClick={() => void share()} className="btn btn-play h-16 text-xl"><Icon name="share" className="h-6 w-6" />{say("Compartilhar")}</button>

      <dialog ref={dialog} aria-labelledby="compartilhar" className="sheet" onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}>
        <div className="p-6">
          <div className="flex items-center justify-between">
            <h2 id="compartilhar" className="title text-[2.6rem]">{say("Compartilhar")}</h2>
            <button type="button" onClick={() => dialog.current?.close()} className="act -mr-3" aria-label={say("Fechar")}><Icon name="close" className="h-6 w-6" /></button>
          </div>
          {preview && <img src={preview} alt="" width={1080} height={1350} className="mx-auto mt-3 h-auto w-full max-w-[17rem] rounded-[1.25rem]" />}
          <div className="mt-5 grid gap-2">
            <a href={whatsappLink({ text, url })} target="_blank" rel="noopener noreferrer" className="btn btn-play"><Icon name="whatsapp" className="h-6 w-6" />{say("Mandar no WhatsApp")}</a>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => void copy()} className="btn btn-quiet px-3"><Icon name={copied === "yes" ? "check" : "link"} />{copied === "yes" ? say("Copiado") : say("Copiar link")}</button>
              {preview && <a href={preview} download={say("meu-resultado-funsona.jpg")} className="btn btn-quiet px-3"><Icon name="download" />{say("Baixar imagem")}</a>}
            </div>
            <p role="status" className={copied === "refused" ? "mt-2 leading-snug" : "sr-only"}>
              {copied === "yes" && say("Link copiado para a área de transferência!")}
              {copied === "refused" && <>{say("Este navegador não deixou copiar. O link é")} <span className="select-all break-all font-semibold">{url}</span></>}
            </p>
          </div>
        </div>
      </dialog>
    </>
  );
}
