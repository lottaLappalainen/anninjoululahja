import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import { fitWithin, photoPathname, photosNoLongerUsed } from "@/lib/photo";
import { toFormValues, toRecipeInput } from "@/lib/recipeForm";
import { RecipeInput } from "@/lib/schema";
import { isAllowedImagePath } from "@/lib/uploads";
import { makeRecipe } from "./fixtures";

const BLOB = "https://abc123.public.blob.vercel-storage.com/images";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  processPhoto: vi.fn(),
}));
vi.mock("@vercel/blob/client", () => ({ upload: mocks.upload }));
vi.mock("@/features/editor/processPhoto", async (original) => ({
  ...(await original<typeof import("@/features/editor/processPhoto")>()),
  processPhoto: mocks.processPhoto,
}));

const { PhotoField, UPLOAD_TIMEOUT_MS } =
  await import("@/features/editor/PhotoField");
const { PhotoError } = await import("@/features/editor/processPhoto");

describe("photo helpers", () => {
  it("scales the longest side down to 1600 px and never up", () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("makes upload names the upload route accepts", () => {
    for (const seed of ["tofu-kasviscurry-p2d5", "Äidin Pullat!!", "", "---"]) {
      const webp = photoPathname(seed, "image/webp");
      expect(isAllowedImagePath(webp), webp).toBe(true);
      expect(webp).toMatch(/\.webp$/);
    }
    expect(photoPathname("x", "image/jpeg")).toMatch(
      /^images\/x-[a-z0-9]{6}\.jpg$/,
    );
    expect(photoPathname("Äidin pullat", "image/webp")).toMatch(
      /^images\/aidin-pullat-/,
    );
  });

  it("finds the photos a save leaves unused", () => {
    const a = { image: `${BLOB}/a-x1.webp` };
    const b = { image: `${BLOB}/b-x2.webp` };
    const none = { image: null };
    const doc = (...recipes: { image: string | null }[]) => ({ recipes });
    expect(photosNoLongerUsed(doc(a), doc(b))).toEqual([a.image]); // replaced
    expect(photosNoLongerUsed(doc(a), doc(none))).toEqual([a.image]); // removed
    expect(photosNoLongerUsed(doc(a, b), doc(b))).toEqual([a.image]); // deleted
    expect(photosNoLongerUsed(doc(a), doc(a))).toEqual([]); // unchanged
    expect(photosNoLongerUsed(doc(none), doc(b))).toEqual([]); // added
    expect(photosNoLongerUsed(doc(), doc(b))).toEqual([]); // new recipe
    // A photo another recipe still shows stays, even when this recipe drops it.
    expect(photosNoLongerUsed(doc(a, a), doc(none, a))).toEqual([]);
    // Never anything outside our own Blob photos.
    expect(
      photosNoLongerUsed(doc({ image: "https://example.com/x.webp" }), doc()),
    ).toEqual([]);
  });

  it("saves the photo chosen in the form", () => {
    const recipe = makeRecipe({ image: `${BLOB}/old-x1.webp` });
    const values = { ...toFormValues(recipe), image: `${BLOB}/new-x2.webp` };
    const input = toRecipeInput(values, recipe, "2026-12-08");
    expect(input.image).toBe(`${BLOB}/new-x2.webp`);
    expect(RecipeInput.safeParse(input).success).toBe(true);
    expect(toRecipeInput({ ...values, image: null }, recipe).image).toBeNull();
  });
});

describe("PhotoField", () => {
  beforeEach(() => {
    mocks.upload.mockReset();
    mocks.processPhoto.mockReset();
    URL.createObjectURL = vi.fn(() => "blob:http://localhost/preview");
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(cleanup);

  const setup = (value: string | null = null) => {
    const onChange = vi.fn();
    const onBusyChange = vi.fn();
    const view = render(
      <ToastProvider>
        <PhotoField
          value={value}
          onChange={onChange}
          nameSeed="tofu-kasviscurry-p2d5"
          onBusyChange={onBusyChange}
        />
      </ToastProvider>,
    );
    const input =
      view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const choose = (file = new File(["x"], "IMG_0001.HEIC")) =>
      act(async () => {
        fireEvent.change(input, { target: { files: [file] } });
      });
    return { onChange, onBusyChange, choose, input };
  };

  const processed = {
    blob: new Blob(["webp"], { type: "image/webp" }),
    contentType: "image/webp" as const,
    width: 1600,
    height: 1200,
  };

  it("offers to add a photo when there is none; the picker takes any image", () => {
    const { input } = setup();
    expect(screen.getByRole("button", { name: /Lisää kuva/ })).toBeTruthy();
    expect(input.accept).toBe("image/*");
  });

  it("shrinks, uploads and reports the new photo URL", async () => {
    mocks.processPhoto.mockResolvedValue(processed);
    let progress!: (e: { percentage: number }) => void;
    let finish!: () => void;
    mocks.upload.mockImplementation(
      (_path, _blob, opts: { onUploadProgress: typeof progress }) =>
        new Promise((resolve) => {
          progress = opts.onUploadProgress;
          finish = () => resolve({ url: `${BLOB}/tofu-x1.webp` });
        }),
    );
    const { onChange, onBusyChange, choose } = setup();
    await choose();

    const [pathname, blob, opts] = mocks.upload.mock.calls[0]!;
    expect(pathname).toMatch(
      /^images\/tofu-kasviscurry-p2d5-[a-z0-9]{6}\.webp$/,
    );
    expect(blob).toBe(processed.blob);
    expect(opts).toMatchObject({
      access: "public",
      handleUploadUrl: "/api/upload",
      contentType: "image/webp",
    });
    expect(onBusyChange).toHaveBeenLastCalledWith(true);

    act(() => progress({ percentage: 42 }));
    expect(screen.getByText("Ladataan kuvaa… 42 %")).toBeTruthy();

    await act(async () => finish());
    expect(onChange).toHaveBeenCalledWith(`${BLOB}/tofu-x1.webp`);
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole("button", { name: "Vaihda kuva" })).toBeTruthy();
  });

  it("shows a friendly error when the photo can't be read", async () => {
    mocks.processPhoto.mockRejectedValue(
      new PhotoError(
        "Kuvaa ei voitu avata. Kokeile toista kuvaa (esim. JPEG).",
      ),
    );
    const { onChange, choose } = setup();
    await choose();
    expect(await screen.findByText(/Kuvaa ei voitu avata/)).toBeTruthy();
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Lisää kuva/ })).toBeTruthy();
  });

  it("offers a retry when the upload fails, and retrying uploads again", async () => {
    mocks.processPhoto.mockResolvedValue(processed);
    mocks.upload.mockRejectedValueOnce(new Error("network"));
    mocks.upload.mockResolvedValueOnce({ url: `${BLOB}/tofu-x2.webp` });
    const { onChange, choose } = setup();
    await choose();
    const retry = await screen.findByRole("button", {
      name: "Yritä uudelleen",
    });
    expect(onChange).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(retry));
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(`${BLOB}/tofu-x2.webp`),
    );
    expect(mocks.processPhoto).toHaveBeenCalledTimes(1);
  });

  it("gives up on an upload that hangs and offers a retry", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      mocks.processPhoto.mockResolvedValue(processed);
      mocks.upload.mockImplementation(
        (_p, _b, opts: { abortSignal: AbortSignal }) =>
          new Promise((_, reject) =>
            opts.abortSignal.addEventListener("abort", () =>
              reject(new Error("aborted")),
            ),
          ),
      );
      const { onChange, onBusyChange, choose } = setup();
      await choose();
      expect(onBusyChange).toHaveBeenLastCalledWith(true);
      await act(async () => vi.advanceTimersByTime(UPLOAD_TIMEOUT_MS));
      expect(
        screen.getByRole("button", { name: "Yritä uudelleen" }),
      ).toBeTruthy();
      expect(onBusyChange).toHaveBeenLastCalledWith(false);
      expect(onChange).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("removes the photo", () => {
    const { onChange } = setup(`${BLOB}/old-x1.webp`);
    expect(screen.getByRole("img", { name: "Reseptin kuva" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Poista kuva" }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
