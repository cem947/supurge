import type { Dosya, KisiGrubu, Kisi, Medya, MedyaGrubu } from './mantik';
export type MedyaSonuc = { toplam: number; gruplar: MedyaGrubu[]; buyukler: Medya[]; atlanan: number; sinirli: boolean };
export type KisiSonuc = { toplam: number; gruplar: KisiGrubu[]; elle: Kisi[][]; sinirli: boolean };
export type MailAyar = { url: string; anahtar: string };
export type Ilerleme = (oran: number, yazi: string) => void;
export type Alan = { bos: number; toplam: number };
export type { Dosya };
