import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import { deleteMyPlay, myPlay } from "@/lib/friends";
import { Sure } from "./pieces";
import { say } from "@/lib/say";

/** On a link that does not open any more: a friend still deletes what this browser sent. */
export default function ForgetMine({ code }: { code: string }) {
  const [state, setState] = useState<{ id: string } | "none" | "gone">("none");
  useEffect(() => {
    const kept = myPlay(code);
    if (kept) setState({ id: kept.id });
  }, [code]);
  if (state === "none") return null;
  return (
    <div className="mt-8" role="status">
      {state === "gone" ? <p className="font-semibold">{say("Pronto. O seu apelido e as suas respostas foram apagados.")}</p> : (
        <Sure
          label={say("Apagar a minha resposta")}
          question={say("Apagar o seu apelido e as suas respostas? Não dá para desfazer.")}
          yes={say("Apagar")}
          onYes={async () => {
            const failed = await deleteMyPlay(code, state.id);
            if (!failed) setState("gone");
            return failed;
          }}
        >
          <Icon name="trash" />{say("Apagar a minha resposta")}
        </Sure>
      )}
    </div>
  );
}
