import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorPage from "@/app/error";
import GlobalError from "@/app/global-error";

afterEach(cleanup);

describe("error page", () => {
  it("explains in Finnish and offers a retry and the way back", () => {
    const retry = vi.fn();
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<ErrorPage error={new Error("boom")} retry={retry} />);

    expect(
      screen.getByRole("heading", { name: "Hups, jokin meni pieleen" }),
    ).toBeTruthy();
    expect(screen.getByText(/Tarkista nettiyhteys/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Yritä uudelleen" }));
    expect(retry).toHaveBeenCalledOnce();
    expect(
      screen
        .getByRole("link", { name: "Takaisin resepteihin" })
        .getAttribute("href"),
    ).toBe("/");
  });
});

describe("global error page", () => {
  it("is a whole Finnish page that reloads the list from its link", () => {
    const html = renderToStaticMarkup(<GlobalError retry={() => {}} />);
    expect(html).toContain('<html lang="fi">');
    expect(html).toContain("Hups, jokin meni pieleen");
    expect(html).toContain("Yritä uudelleen");
    // A plain link (full page load), not client navigation.
    expect(html).toMatch(/<a href="\/"[^>]*>Takaisin resepteihin<\/a>/);
  });
});
