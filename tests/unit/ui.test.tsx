import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  Button,
  Chip,
  ConfirmDialog,
  NumberField,
  SegmentedControl,
  StarRating,
  Toggle,
  ToastProvider,
  useToast,
  type Rating,
} from "@/components/ui";
import { formatNumberInput } from "@/components/ui/Field";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Chip", () => {
  test("toggles and reports pressed state", () => {
    function Demo() {
      const [on, setOn] = useState(false);
      return (
        <Chip pressed={on} onPressedChange={setOn}>
          Vegaaninen
        </Chip>
      );
    }
    render(<Demo />);
    const chip = screen.getByRole("button", { name: "Vegaaninen" });
    expect(chip.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(chip);
    expect(chip.getAttribute("aria-pressed")).toBe("true");
  });
});

describe("SegmentedControl", () => {
  function Demo() {
    const [store, setStore] = useState<"K" | "S">("K");
    return (
      <SegmentedControl
        label="Kauppa"
        value={store}
        onChange={setStore}
        options={[
          { value: "K", label: "K-kauppa" },
          { value: "S", label: "S-kauppa" },
        ]}
      />
    );
  }

  test("selects by click and keeps only the selected segment tabbable", () => {
    render(<Demo />);
    const k = screen.getByRole("radio", { name: "K-kauppa" });
    const s = screen.getByRole("radio", { name: "S-kauppa" });
    expect(k.getAttribute("aria-checked")).toBe("true");
    expect(s.tabIndex).toBe(-1);
    fireEvent.click(s);
    expect(s.getAttribute("aria-checked")).toBe("true");
    expect(k.tabIndex).toBe(-1);
  });

  test("moves with arrow keys and wraps around", () => {
    render(<Demo />);
    const k = screen.getByRole("radio", { name: "K-kauppa" });
    fireEvent.keyDown(k, { key: "ArrowRight" });
    expect(
      screen
        .getByRole("radio", { name: "S-kauppa" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    fireEvent.keyDown(screen.getByRole("radio", { name: "S-kauppa" }), {
      key: "ArrowRight",
    });
    expect(k.getAttribute("aria-checked")).toBe("true");
  });
});

describe("StarRating", () => {
  function Demo({ initial }: { initial: Rating | null }) {
    const [value, setValue] = useState<Rating | null>(initial);
    return (
      <>
        <StarRating value={value} onChange={setValue} />
        <output>{value ?? "none"}</output>
      </>
    );
  }

  test("sets a rating and clears it when the same star is tapped again", () => {
    render(<Demo initial={null} />);
    fireEvent.click(screen.getByRole("radio", { name: "4/5 tähteä" }));
    expect(screen.getByText("4")).toBeDefined();
    fireEvent.click(screen.getByRole("radio", { name: "4/5 tähteä" }));
    expect(screen.getByText("none")).toBeDefined();
  });

  test("arrow keys change the rating within 1–5", () => {
    render(<Demo initial={5} />);
    fireEvent.keyDown(screen.getByRole("radio", { name: "5/5 tähteä" }), {
      key: "ArrowRight",
    });
    expect(screen.getByText("5")).toBeDefined();
    fireEvent.keyDown(screen.getByRole("radio", { name: "5/5 tähteä" }), {
      key: "ArrowLeft",
    });
    expect(screen.getByText("4")).toBeDefined();
  });
});

describe("NumberField", () => {
  function Demo({ decimal }: { decimal?: boolean }) {
    const [value, setValue] = useState<number | null>(null);
    return (
      <>
        <NumberField
          label="Hinta"
          decimal={decimal}
          value={value}
          onValueChange={setValue}
        />
        <output data-testid="value">{String(value)}</output>
      </>
    );
  }

  test("accepts a Finnish decimal comma", () => {
    render(<Demo decimal />);
    fireEvent.change(screen.getByLabelText("Hinta"), {
      target: { value: "3,49" },
    });
    expect(screen.getByTestId("value").textContent).toBe("3.49");
  });

  test("reports null and shows an error for something that is not a number", () => {
    render(<Demo decimal />);
    fireEvent.change(screen.getByLabelText("Hinta"), {
      target: { value: "1,2,3" },
    });
    expect(screen.getByTestId("value").textContent).toBe("null");
    expect(screen.getByText("Tarkista numero.")).toBeDefined();
  });

  test("integer fields drop letters and decimal separators", () => {
    render(<Demo />);
    const input = screen.getByLabelText("Hinta") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "2a5,5" } });
    expect(input.value).toBe("255");
    expect(screen.getByTestId("value").textContent).toBe("255");
  });

  test("empty means null", () => {
    render(<Demo decimal />);
    fireEvent.change(screen.getByLabelText("Hinta"), { target: { value: "" } });
    expect(screen.getByTestId("value").textContent).toBe("null");
  });

  test("shows numbers with a comma", () => {
    expect(formatNumberInput(3.49)).toBe("3,49");
    expect(formatNumberInput(null)).toBe("");
  });
});

describe("Toggle", () => {
  test("is a switch that flips on tap", () => {
    function Demo() {
      const [on, setOn] = useState(false);
      return <Toggle label="Vegaaninen" checked={on} onCheckedChange={setOn} />;
    }
    render(<Demo />);
    const toggle = screen.getByRole("switch", { name: "Vegaaninen" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("true");
  });
});

describe("Toast", () => {
  function Trigger({ onRetry }: { onRetry?: () => void }) {
    const toast = useToast();
    return (
      <Button
        onClick={() =>
          toast.show(
            onRetry
              ? { message: "Tallennus epäonnistui", tone: "error", onRetry }
              : { message: "Tallennettu" },
          )
        }
      >
        Näytä
      </Button>
    );
  }

  test("shows a message and hides it after a while", () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Näytä" }));
    expect(screen.getByText("Tallennettu")).toBeDefined();
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(screen.queryByText("Tallennettu")).toBeNull();
  });

  test("error toast offers a retry", () => {
    const onRetry = vi.fn();
    render(
      <ToastProvider>
        <Trigger onRetry={onRetry} />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Näytä" }));
    fireEvent.click(screen.getByRole("button", { name: "Yritä uudelleen" }));
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.queryByText("Tallennus epäonnistui")).toBeNull();
  });
});

describe("ConfirmDialog", () => {
  test("calls onConfirm and closes", () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Poistetaanko resepti?"
        confirmLabel="Poista"
        tone="danger"
        onConfirm={onConfirm}
      />,
    );
    expect(
      screen.getByRole("dialog", { name: "Poistetaanko resepti?" }),
    ).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Poista" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
