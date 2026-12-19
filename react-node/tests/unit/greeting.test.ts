import { describe, expect, it } from "vitest";
import { greetingForDate, greetingForHour, isBirthdayToday, validateDateOfBirth } from "../../server/src/services/greeting";
import { classifyProfileImage } from "../../server/src/services/files";

describe("dashboard greetings", () => {
  it("uses Asia/Kolkata hour boundaries", () => {
    expect(greetingForHour(5)).toBe("Good morning");
    expect(greetingForHour(11)).toBe("Good morning");
    expect(greetingForHour(12)).toBe("Good afternoon");
    expect(greetingForHour(16)).toBe("Good afternoon");
    expect(greetingForHour(17)).toBe("Good evening");
    expect(greetingForHour(20)).toBe("Good evening");
    expect(greetingForHour(21)).toBe("Good night");
    expect(greetingForHour(4)).toBe("Good night");
  });

  it("does not use UTC hours for the greeting", () => {
    const utcMorningInIndia = new Date("2026-12-19T01:30:00.000Z");
    expect(greetingForDate(utcMorningInIndia)).toBe("Good morning");
    const utcEveningInIndia = new Date("2026-12-19T16:00:00.000Z");
    expect(greetingForDate(utcEveningInIndia)).toBe("Good night");
  });
});

describe("birthday detection", () => {
  it("matches day and month and ignores the birth year", () => {
    const today = new Date("2026-12-19T06:00:00.000Z");
    expect(isBirthdayToday("1990-12-19", today)).toBe(true);
    expect(isBirthdayToday("1990-12-20", today)).toBe(false);
    expect(isBirthdayToday("", today)).toBe(false);
  });

  it("uses 28 February for 29 February birthdays in non-leap years", () => {
    expect(isBirthdayToday("1992-02-29", new Date("2026-02-28T06:00:00.000Z"))).toBe(true);
    expect(isBirthdayToday("1992-02-29", new Date("2026-03-01T06:00:00.000Z"))).toBe(false);
    expect(isBirthdayToday("1992-02-29", new Date("2024-02-29T06:00:00.000Z"))).toBe(true);
    expect(isBirthdayToday("1992-02-29", new Date("2024-02-28T06:00:00.000Z"))).toBe(false);
  });

  it("rejects future and invalid dates and allows empty values", () => {
    expect(validateDateOfBirth("")).toBeNull();
    expect(validateDateOfBirth("1990-12-19")).toBe("1990-12-19");
    expect(() => validateDateOfBirth("2026-02-31")).toThrow(/valid date/);
    expect(() => validateDateOfBirth("2099-01-01")).toThrow(/future/);
  });
});

describe("profile images", () => {
  it("accepts jpg png and webp and rejects other types", () => {
    expect(classifyProfileImage("photo.jpg", 1200)).toBe("image");
    expect(classifyProfileImage("photo.webp", 1200)).toBe("image");
    expect(() => classifyProfileImage("photo.gif", 1200)).toThrow(/JPG/);
    expect(() => classifyProfileImage("photo.pdf", 1200)).toThrow(/JPG/);
  });
});
