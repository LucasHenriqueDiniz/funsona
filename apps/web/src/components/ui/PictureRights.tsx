import { say } from "@/lib/say";
/** Said once beside the buttons that send a picture. */
export default function PictureRights({ className = "" }: { className?: string }) {
  return <p className={`field-hint ${className}`}>{say("Ao enviar uma imagem, você confirma que tem o direito de usar essa imagem.")}</p>;
}
