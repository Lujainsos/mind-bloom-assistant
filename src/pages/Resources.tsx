import { useState } from "react";
import { motion } from "framer-motion";
import { Phone, Globe, BookOpen, Building2, MapPin } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { countryResources } from "@/lib/resources";
import { PageTour } from "@/components/PageTour";

const Resources = () => {
  const { t } = useTranslation();
  const [code, setCode] = useState("tr");
  const country = countryResources.find((c) => c.code === code)!;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <PageTour
        id="resources"
        steps={[
          { selector: '[data-tour="resources-country"]', title: "Pick your country", body: "Switch between Turkey, KKTC, and Sudan to see local hotlines and clinics." },
          { selector: '[data-tour="resources-hotlines"]', title: "Crisis hotlines", body: "Tap a number to call directly. These are free, confidential support lines." },
        ]}
      />
      <main className="container mx-auto px-4 pt-24 pb-16 max-w-4xl">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-8 text-center">
          <h1 className="font-display font-bold text-3xl md:text-4xl text-foreground mb-2">
            {t("resources.title")}
          </h1>
          <p className="text-muted-foreground text-sm">{t("resources.subtitle")}</p>
        </motion.div>

        <div className="mb-8" data-tour="resources-country">
          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">
            {t("resources.selectCountry")}
          </p>
          <div className="flex flex-wrap gap-2">
            {countryResources.map((c) => (
              <Button
                key={c.code}
                variant={code === c.code ? "default" : "outline"}
                onClick={() => setCode(c.code)}
                className="gap-2"
              >
                <span className="text-lg">{c.flag}</span> {c.name}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          <Card className="p-5" data-tour="resources-hotlines">
            <h2 className="flex items-center gap-2 font-display font-bold text-foreground mb-3">
              <Phone className="h-4 w-4 text-primary" /> {t("resources.hotlines")}
            </h2>
            <div className="space-y-3">
              {country.hotlines.map((h, i) => (
                <div key={i} className="text-sm">
                  <p className="font-medium text-foreground">{h.name}</p>
                  <a
                    href={`tel:${h.number.replace(/\s/g, "")}`}
                    dir="ltr"
                    className="inline-block text-primary font-bold hover:underline ltr"
                  >
                    {h.number}
                  </a>
                  {h.hours && <p className="text-xs text-muted-foreground">⏰ {h.hours}</p>}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display font-bold text-foreground mb-3">
              <Building2 className="h-4 w-4 text-primary" /> {t("resources.clinics")}
            </h2>
            <div className="space-y-3">
              {country.clinics.map((c, i) => (
                <div key={i} className="text-sm">
                  <p className="font-medium text-foreground">{c.name}</p>
                  {c.city && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {c.city}
                    </p>
                  )}
                  {c.phone && (
                    <a
                      href={`tel:${c.phone.replace(/\s/g, "")}`}
                      dir="ltr"
                      className="inline-block text-xs text-primary hover:underline ltr"
                    >
                      {c.phone}
                    </a>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display font-bold text-foreground mb-3">
              <Globe className="h-4 w-4 text-primary" /> {t("resources.directories")}
            </h2>
            <div className="space-y-2">
              {country.directories.map((d, i) => (
                <a
                  key={i}
                  href={d.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-sm text-primary hover:underline"
                >
                  {d.name} ↗
                </a>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display font-bold text-foreground mb-3">
              <BookOpen className="h-4 w-4 text-primary" /> {t("resources.reading")}
            </h2>
            <div className="space-y-2">
              {country.reading.map((b, i) => (
                <div key={i} className="text-sm">
                  <p className="font-medium text-foreground">{b.title}</p>
                  <p className="text-xs text-muted-foreground">{b.author}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default Resources;