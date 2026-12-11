"use client";

import { useState, type ReactNode } from "react";
import {
  Button,
  Card,
  Chip,
  ConfirmDialog,
  Dropdown,
  EmptyState,
  FishLoader,
  ICON_NAMES,
  Icon,
  IconButton,
  NumberField,
  SegmentedControl,
  Sheet,
  StarRating,
  StarsDisplay,
  Tag,
  TextField,
  Textarea,
  Toggle,
  useToast,
  type Rating,
} from "@/components/ui";

const swatches = [
  ["main", "#ffaad3", "bg-main"],
  ["main-soft", "#ffd9ec", "bg-main-soft"],
  ["top", "#ffd3e8", "bg-top"],
  ["sea2", "#b9c8ff", "bg-sea2"],
  ["sea2-soft", "#e6ecff", "bg-sea2-soft"],
  ["sea2-ink", "#3a4494", "bg-sea2-ink"],
  ["ink / on-main", "#5c2134", "bg-ink"],
  ["soft", "#8f4c64", "bg-soft"],
  ["acc", "#ad2d6c", "bg-acc"],
  ["danger", "#b82a45", "bg-danger"],
  ["card", "vaaleanpunainen 80 %", "bg-card"],
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[22px]">{title}</h2>
      {children}
    </section>
  );
}

export function UiShowcase() {
  const toast = useToast();
  const [filters, setFilters] = useState({
    pw: true,
    vegan: false,
    tried: false,
    notTried: false,
  });
  const [store, setStore] = useState<"K" | "S">("K");
  const [workout, setWorkout] = useState<string | null>(null);
  const [sort, setSort] = useState("newest");
  const [rating, setRating] = useState<Rating | null>(4);
  const [title, setTitle] = useState("Kana-pestopasta");
  const [protein, setProtein] = useState<number | null>(38);
  const [price, setPrice] = useState<number | null>(3.49);
  const [minutes, setMinutes] = useState<number | null>(20);
  const [vegan, setVegan] = useState(false);
  const [preWorkout, setPreWorkout] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <main className="mx-auto flex w-full max-w-[520px] flex-col gap-8 pt-safe px-safe pb-[calc(24vh+40px)]">
      <header className="flex flex-col gap-1">
        <h1 className="text-[40px]">UI-komponentit</h1>
        <p className="font-semibold text-soft">
          Kehitysnäkymä vaiheesta 2. Ei näy tuotannossa.
        </p>
      </header>

      <Section title="Värit">
        <div className="grid grid-cols-2 gap-2">
          {swatches.map(([name, value, bg]) => (
            <Card key={name} padding="sm" className="flex items-center gap-3">
              <span
                className={`size-10 flex-none rounded-xl border border-line ${bg}`}
              />
              <span className="min-w-0 text-sm">
                <b className="block">{name}</b>
                <span className="text-soft">{value}</span>
              </span>
            </Card>
          ))}
        </div>
      </Section>

      <Section title="Typografia">
        <Card className="flex flex-col gap-2">
          <h1 className="text-[40px]">Reseptit</h1>
          <h2 className="text-[30px]">Kirsikkapiirakka</h2>
          <h3 className="text-[21px]">Ainekset</h3>
          <p>
            Leipäteksti on Nunitoa 16 px. Otsikot ovat Fredokaa. Päivämäärä
            4.12.2026, hinta 3,49 €.
          </p>
          <p className="text-sm font-semibold text-soft">
            Toissijainen teksti · 30 min · 38 g proteiinia
          </p>
        </Card>
      </Section>

      <Section title="Painikkeet">
        <div className="flex flex-wrap gap-2">
          <Button icon="plus">Lisää resepti</Button>
          <Button variant="secondary">Peruuta</Button>
          <Button variant="ghost" icon="edit">
            Muokkaa
          </Button>
          <Button variant="danger" icon="trash">
            Poista
          </Button>
          <Button disabled>Ei käytössä</Button>
        </div>
        <Button size="lg" fullWidth>
          Tallenna
        </Button>
        <div className="flex gap-2">
          <IconButton icon="chevronLeft" label="Takaisin" />
          <IconButton icon="edit" label="Muokkaa" />
          <IconButton icon="close" label="Sulje" variant="ghost" />
        </div>
      </Section>

      <Section title="Suodattimet ja tunnisteet">
        <div className="-mx-4 scrollbar-none flex gap-2 overflow-x-auto px-4 pb-1">
          <Chip
            icon="bolt"
            pressed={filters.pw}
            onPressedChange={(v) => setFilters((f) => ({ ...f, pw: v }))}
          >
            Treeniä ennen
          </Chip>
          <Chip
            icon="leaf"
            pressed={filters.vegan}
            onPressedChange={(v) => setFilters((f) => ({ ...f, vegan: v }))}
          >
            Vegaaninen
          </Chip>
          <Chip
            pressed={filters.tried}
            onPressedChange={(v) =>
              setFilters((f) => ({ ...f, tried: v, notTried: false }))
            }
          >
            Kokeiltu
          </Chip>
          <Chip
            pressed={filters.notTried}
            onPressedChange={(v) =>
              setFilters((f) => ({ ...f, notTried: v, tried: false }))
            }
          >
            Ei vielä kokeiltu
          </Chip>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Tag>Iltsukkapaltsukka</Tag>
          <Tag>
            <Icon name="bolt" size={13} />
            Treeniä ennen
          </Tag>
          <Tag>Vegaaninen</Tag>
        </div>
      </Section>

      <Section title="Valitsin">
        <SegmentedControl
          label="Kauppa"
          value={store}
          onChange={setStore}
          options={[
            { value: "K", label: "K-kauppa" },
            { value: "S", label: "S-kauppa" },
          ]}
        />
      </Section>

      <Section title="Pudotusvalikko">
        <div className="flex flex-wrap items-center gap-2">
          <Dropdown
            label="Treeni"
            icon="bolt"
            clearLabel="Kaikki"
            value={workout}
            onChange={setWorkout}
            options={[
              { value: "30", label: "30 min ennen" },
              { value: "60", label: "1 h ennen" },
              { value: "120", label: "2 h ennen" },
              { value: "post", label: "Treenin jälkeen" },
            ]}
          />
          <Dropdown
            label="Järjestys"
            icon="sort"
            variant="plain"
            value={sort}
            onChange={(v) => v && setSort(v)}
            options={[
              { value: "newest", label: "Uusimmat" },
              { value: "rating", label: "Parhaiksi arvioidut" },
            ]}
          />
        </div>
      </Section>

      <Section title="Kortti ja tähdet">
        <Card
          padding="sm"
          className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-3.5"
        >
          <div className="grid size-[84px] place-items-center rounded-2xl bg-gradient-to-br from-[#fff6e0] to-[#ffd6e6]">
            <Icon name="star" size={32} className="text-main" />
          </div>
          <div className="min-w-0">
            <h3 className="mb-1 text-[19px]">Kana-pestopasta</h3>
            <p className="text-sm font-semibold text-soft">
              Päivällinen · 20 min · 38 g proteiinia
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Tag tone="blue">Treeniä ennen</Tag>
              <StarsDisplay value={5} size={14} />
            </div>
          </div>
        </Card>
        <Card className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold">Oma arvio</span>
          <StarRating value={rating} onChange={setRating} />
        </Card>
        <p className="text-sm text-soft">
          Napauta samaa tähteä uudelleen poistaaksesi arvion. Nyt:{" "}
          {rating ?? "ei arviota"}
        </p>
      </Section>

      <Section title="Lomakekentät">
        <Card className="flex flex-col gap-4">
          <TextField
            label="Nimi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            error={title.trim() ? undefined : "Anna reseptille nimi."}
          />
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Proteiini / annos"
              unit="g"
              decimal
              optional
              value={protein}
              onValueChange={setProtein}
            />
            <NumberField
              label="Valmistusaika"
              unit="min"
              optional
              value={minutes}
              onValueChange={setMinutes}
            />
          </div>
          <NumberField
            label="Hinta"
            unit="€"
            decimal
            value={price}
            onValueChange={setPrice}
            hint="Pilkku tai piste käy: 3,49"
          />
          <Textarea
            label="Muistiinpanot"
            optional
            placeholder="Vinkit, vaihtoehdot…"
          />
          <div className="flex flex-col divide-y divide-line">
            <Toggle
              label="Vegaaninen"
              checked={vegan}
              onCheckedChange={setVegan}
              leading={<Icon name="leaf" size={20} />}
            />
            <Toggle
              label="Treeniä ennen"
              description="Paljon hiilihydraatteja ja helppo sulattaa"
              checked={preWorkout}
              onCheckedChange={setPreWorkout}
              leading={<Icon name="bolt" size={20} />}
            />
          </div>
          <p className="text-sm text-soft">
            Arvot: proteiini {String(protein)}, aika {String(minutes)}, hinta{" "}
            {String(price)}
          </p>
        </Card>
      </Section>

      <Section title="Paneeli, kysymys ja ilmoitukset">
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            icon="filter"
            onClick={() => setSheetOpen(true)}
          >
            Suodattimet
          </Button>
          <Button
            variant="danger"
            icon="trash"
            onClick={() => setDialogOpen(true)}
          >
            Poista resepti
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast.show({ message: "Tallennettu" })}
          >
            Onnistui
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              toast.show({
                message: "Tallennus epäonnistui",
                tone: "error",
                onRetry: () => toast.show({ message: "Tallennettu" }),
              })
            }
          >
            Virhe
          </Button>
        </div>
      </Section>

      <Section title="Kuvakkeet">
        <Card className="grid grid-cols-4 gap-3 text-center text-[13px] text-soft">
          {ICON_NAMES.map((name) => (
            <div key={name} className="flex flex-col items-center gap-1">
              <Icon name={name} size={22} className="text-ink" />
              <span className="break-all">{name}</span>
            </div>
          ))}
        </Card>
      </Section>

      <Section title="Lataus">
        <div className="flex justify-center py-4">
          <FishLoader />
        </div>
      </Section>

      <Section title="Tyhjä tila">
        <EmptyState
          title="Ei vielä reseptejä"
          text="Lisää ensimmäinen suosikkisi, niin se löytyy aina täältä."
          action={<Button icon="plus">Lisää ensimmäinen resepti</Button>}
        />
      </Section>

      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Suodattimet"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                setFilters({
                  pw: false,
                  vegan: false,
                  tried: false,
                  notTried: false,
                })
              }
            >
              Tyhjennä
            </Button>
            <Button fullWidth onClick={() => setSheetOpen(false)}>
              Näytä 12 reseptiä
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <h3 className="text-lg">Ateria</h3>
            <div className="flex flex-wrap gap-2">
              {[
                "Aamupala",
                "Lounas",
                "Päivällinen",
                "Iltsukkapaltsukka",
                "Jälkiruoka",
              ].map((meal, i) => (
                <Chip key={meal} pressed={i === 3} onPressedChange={() => {}}>
                  {meal}
                </Chip>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-lg">Proteiini / annos</h3>
            <div className="flex flex-wrap gap-2">
              {["10 g+", "20 g+", "30 g+", "40 g+"].map((p, i) => (
                <Chip key={p} pressed={i === 1} onPressedChange={() => {}}>
                  {p}
                </Chip>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-lg">Valmistusaika</h3>
            <div className="flex flex-wrap gap-2">
              {["Alle 15 min", "Alle 30 min", "Alle 60 min"].map((t) => (
                <Chip key={t} pressed={false} onPressedChange={() => {}}>
                  {t}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Poistetaanko resepti?"
        description="Kana-pestopasta poistetaan. Voit palauttaa sen varmuuskopiosta."
        confirmLabel="Poista"
        tone="danger"
        onConfirm={() => toast.show({ message: "Resepti poistettu" })}
      />
    </main>
  );
}
