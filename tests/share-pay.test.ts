import { describe, it, expect } from "vitest";
import { upiLink, validUpiId } from "../src/components/UpiPay";
import { invitationMessage, whatsappShareUrl } from "../src/lib/share";

describe("UPI pay link", () => {
  it("accepts real-looking UPI IDs and rejects others", () => {
    expect(validUpiId("kamla.devi@okaxis")).toBe(true);
    expect(validUpiId("9876543210@ybl")).toBe(true);
    expect(validUpiId("kamla")).toBe(false);
    expect(validUpiId("kamla@")).toBe(false);
    expect(validUpiId("a b@ybl")).toBe(false);
  });
  it("fills in payee, amount and an INR note, nothing else", () => {
    const url = new URL(
      upiLink("kamla@okaxis", "Kamla", 5800, "Zubaan March 2026 pay"),
    );
    expect(url.protocol).toBe("upi:");
    expect(url.href).toContain("pa=kamla@okaxis&");
    expect(url.href).toContain("tn=Zubaan%20March%202026%20pay");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      pa: "kamla@okaxis",
      pn: "Kamla",
      am: "5800.00",
      cu: "INR",
      tn: "Zubaan March 2026 pay",
    });
  });
});

describe("WhatsApp invitation", () => {
  it("puts the whole message, link included, in the wa.me text", () => {
    const link = "https://zubaan-voice.vercel.app/?invitation=1#join=abc";
    const url = new URL(whatsappShareUrl(invitationMessage(link, "kamla_b")));
    expect(url.origin).toBe("https://wa.me");
    const text = url.searchParams.get("text")!;
    expect(text).toContain(link);
    expect(text).toContain("sign in as kamla_b");
  });
});
