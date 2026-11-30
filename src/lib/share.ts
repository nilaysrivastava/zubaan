// WhatsApp is where workers and households already talk. wa.me opens the app
// (or WhatsApp Web) with the message ready; the person still picks who gets it.
export function invitationMessage(link: string, username?: string) {
  return `Zubaan: I've started our work agreement. Open this link${username ? ` and sign in as ${username}` : ""} to hear it and approve it in your own language. ${link}`;
}
export function whatsappShareUrl(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
