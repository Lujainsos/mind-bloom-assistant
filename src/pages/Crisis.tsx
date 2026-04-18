import { motion } from "framer-motion";
import { Phone, Globe, Heart, AlertTriangle, MessageCircle } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Card } from "@/components/ui/card";

type Hotline = {
  country: string;
  flag: string;
  name: string;
  number: string;
  hours?: string;
  text?: string;
};

const hotlines: Hotline[] = [
  { country: "Northern Cyprus (KKTC)", flag: "🇨🇾", name: "Emergency", number: "112", hours: "24/7" },
  { country: "Turkey", flag: "🇹🇷", name: "Emergency / Suicide Prevention", number: "182 → 2", hours: "24/7" },
  { country: "United States", flag: "🇺🇸", name: "988 Suicide & Crisis Lifeline", number: "988", text: "Text HOME to 741741", hours: "24/7" },
  { country: "United Kingdom", flag: "🇬🇧", name: "Samaritans", number: "116 123", hours: "24/7" },
  { country: "Canada", flag: "🇨🇦", name: "Talk Suicide Canada", number: "1-833-456-4566", text: "Text 45645", hours: "24/7" },
  { country: "Australia", flag: "🇦🇺", name: "Lifeline Australia", number: "13 11 14", hours: "24/7" },
  { country: "Germany", flag: "🇩🇪", name: "Telefonseelsorge", number: "0800 111 0 111", hours: "24/7" },
  { country: "France", flag: "🇫🇷", name: "Suicide Écoute", number: "01 45 39 40 00", hours: "24/7" },
  { country: "Spain", flag: "🇪🇸", name: "Teléfono de la Esperanza", number: "717 003 717", hours: "24/7" },
  { country: "Italy", flag: "🇮🇹", name: "Telefono Amico", number: "02 2327 2327", hours: "Daily 10am–12am" },
  { country: "Netherlands", flag: "🇳🇱", name: "113 Zelfmoordpreventie", number: "113", hours: "24/7" },
  { country: "India", flag: "🇮🇳", name: "iCall", number: "9152987821", hours: "Mon–Sat 8am–10pm" },
  { country: "Japan", flag: "🇯🇵", name: "TELL Lifeline", number: "03-5774-0992", hours: "Daily" },
  { country: "Brazil", flag: "🇧🇷", name: "CVV", number: "188", hours: "24/7" },
  { country: "Mexico", flag: "🇲🇽", name: "SAPTEL", number: "55 5259 8121", hours: "24/7" },
  { country: "South Africa", flag: "🇿🇦", name: "SADAG Suicide Crisis Line", number: "0800 567 567", hours: "24/7" },
  { country: "International", flag: "🌍", name: "Find a Helpline (search by country)", number: "findahelpline.com", hours: "Online directory" },
];

const Crisis = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto px-4 pt-24 pb-16 max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-destructive/10 text-destructive font-medium text-sm mb-4">
            <AlertTriangle className="h-4 w-4" />
            If you are in immediate danger, please call your local emergency number now.
          </div>
          <h1 className="font-display font-bold text-4xl md:text-5xl text-foreground mb-3">
            Crisis Support
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            You are not alone. Trained humans are ready to listen — for free, confidentially, in your country and language.
          </p>
        </motion.div>

        <Card className="p-6 mb-8 border-primary/20 bg-gradient-card">
          <div className="flex gap-4 items-start">
            <div className="p-3 rounded-full bg-primary/10 shrink-0">
              <Heart className="h-5 w-5 text-primary fill-primary" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-foreground mb-2">A note from MindEase</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                MindEase is a wellness companion — it is <strong>not</strong> a replacement for professional crisis care.
                If you are having thoughts of harming yourself or others, please reach out to a hotline below or go to your nearest emergency room. Your life matters. 💜
              </p>
            </div>
          </div>
        </Card>

        <div className="grid sm:grid-cols-2 gap-4">
          {hotlines.map((h, i) => (
            <motion.div
              key={h.country}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
            >
              <Card className="p-5 h-full hover:shadow-card transition-shadow">
                <div className="flex items-start gap-3 mb-3">
                  <span className="text-2xl" aria-hidden>{h.flag}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-bold text-foreground text-sm">{h.country}</p>
                    <p className="text-xs text-muted-foreground">{h.name}</p>
                  </div>
                </div>
                <div className="space-y-2 text-sm">
                  <a
                    href={h.number.startsWith("find") ? "https://findahelpline.com" : `tel:${h.number.replace(/\s/g, "")}`}
                    target={h.number.startsWith("find") ? "_blank" : undefined}
                    rel="noreferrer"
                    className="flex items-center gap-2 text-primary font-bold hover:underline"
                  >
                    {h.number.startsWith("find") ? <Globe className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
                    {h.number}
                  </a>
                  {h.text && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <MessageCircle className="h-3.5 w-3.5" /> {h.text}
                    </div>
                  )}
                  {h.hours && (
                    <p className="text-xs text-muted-foreground">⏰ {h.hours}</p>
                  )}
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </main>
    </div>
  );
};

export default Crisis;
