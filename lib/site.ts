export const WHATSAPP_NUMBER = "5547991869689";
export const CONTACT_EMAIL = "ateliedelazari@gmail.com";
export const CONTACT_PHONE = "(47) 99186-9689";

function link(texto: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(texto)}`;
}

/** Link do WhatsApp com mensagem pré-preenchida para um produto. */
export function whatsappLink(produto?: string) {
  return link(
    produto
      ? `Olá! Tenho interesse no produto "${produto}" do Atêlie Delazari.`
      : "Olá! Gostaria de saber mais sobre as peças do Atêlie Delazari.",
  );
}

/** Link do WhatsApp para consultar a disponibilidade de uma peça. */
export function whatsappDisponibilidade(produto: string, preco: string) {
  return link(
    `Olá! Gostaria de verificar a disponibilidade da peça "${produto}" (${preco}) do Atêlie Delazari.`,
  );
}

/** Link do WhatsApp com o kit personalizado montado pelo cliente. */
export function whatsappKit(itens: { nome: string }[]) {
  if (itens.length === 0) {
    return link(
      "Olá! Gostaria de montar um kit personalizado com as peças do Atêlie Delazari.",
    );
  }

  const lista = itens.map((p) => `• ${p.nome}`).join("\n");
  const desconto =
    itens.length >= 3
      ? "\n\nComo escolhi 3 ou mais peças, gostaria de saber sobre o desconto especial."
      : "";

  return link(
    `Olá! Montei um kit personalizado no site do Atêlie Delazari com estas peças:\n\n${lista}${desconto}\n\nPoderia me passar o valor?`,
  );
}
