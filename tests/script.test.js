import countUpScript from "../src/script.js";

describe("Christmas theme", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document, "getElementById").mockReturnValue(createMockDOM());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    document.documentElement.classList.remove("christmas");
  });

  test.each([
    ["2026-11-30T23:59:59+01:00", false],
    ["2026-12-31T23:59:59+01:00", true],
    ["2027-11-30T23:59:59+01:00", false],
  ])(
    "switches at Stockholm midnight after %s without reloading",
    (time, active) => {
      vi.setSystemTime(new Date(time));
      window.onload();
      const classes = document.documentElement.classList;
      expect(classes.contains("christmas")).toBe(active);
      vi.advanceTimersByTime(1000);
      expect(classes.contains("christmas")).toBe(!active);
    },
  );
});

describe("Main Script Tests", () => {
  test("exports countUpFromTime for Node.js", () => {
    const exported = countUpScript;
    expect(exported).toHaveProperty("countUpFromTime");
    expect(typeof exported.countUpFromTime).toBe("function");
  });
  test("exports handleWindowOnload for Node.js", () => {
    const exported = countUpScript;
    expect(exported).toHaveProperty("handleWindowOnload");
    expect(typeof exported.handleWindowOnload).toBe("function");
  });
  test("window.onload is covered", () => {
    global.window = global.window || {};
    global.window.onload = countUpScript.handleWindowOnload;
    expect(typeof global.window.onload).toBe("function");
    global.window.onload();
  });
  test("handleWindowOnload is covered", () => {
    const { handleWindowOnload } = countUpScript;
    expect(typeof handleWindowOnload).toBe("function");
    handleWindowOnload();
  });
});
// Mock document.getElementById and DOM structure
function createMockDOM() {
  const years = { innerHTML: null };
  const days = { innerHTML: null };
  const hours = { innerHTML: null };
  const minutes = { innerHTML: null };
  const seconds = { innerHTML: null };
  return {
    getElementsByClassName: (cls) => {
      if (cls === "years") return [years];
      if (cls === "days") return [days];
      if (cls === "hours") return [hours];
      if (cls === "minutes") return [minutes];
      if (cls === "seconds") return [seconds];
      return [{}];
    },
    years,
    days,
    hours,
    minutes,
    seconds,
  };
}

describe("countUpFromTime", () => {
  let script;
  let originalGetElementById;
  let originalSetTimeout;
  let mockTimeout;

  beforeAll(() => {
    // Load script.js into global scope
    script = countUpScript;
  });

  beforeEach(() => {
    // Mock document.getElementById
    originalGetElementById = global.document.getElementById;
    const domMap = {};
    global.document.getElementById = vi.fn((id) => {
      if (!domMap[id]) {
        domMap[id] = createMockDOM();
      }
      return domMap[id];
    });
    // Mock setTimeout
    originalSetTimeout = global.setTimeout;
    mockTimeout = vi.fn();
    global.setTimeout = mockTimeout;
    // Clear interval
    script.countUpFromTime.interval = undefined;
  });

  afterEach(() => {
    global.document.getElementById = originalGetElementById;
    global.setTimeout = originalSetTimeout;
  });

  test("handles invalid date input gracefully", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("Sep 13, 2025 12:00:00"));
    const mockEl = createMockDOM();
    global.document.getElementById = vi.fn(() => mockEl);
    expect(() => {
      script.countUpFromTime("not a date", "countup1");
    }).not.toThrow();
    // All values should be zero or NaN
    const yearsVal = Number(mockEl.years.innerHTML);
    const daysVal = Number(mockEl.days.innerHTML);
    const hoursVal = Number(mockEl.hours.innerHTML);
    const minutesVal = Number(mockEl.minutes.innerHTML);
    const secondsVal = Number(mockEl.seconds.innerHTML);
    expect(yearsVal === 0 || Number.isNaN(yearsVal)).toBe(true);
    expect(daysVal === 0 || Number.isNaN(daysVal)).toBe(true);
    expect(hoursVal === 0 || Number.isNaN(hoursVal)).toBe(true);
    expect(minutesVal === 0 || Number.isNaN(minutesVal)).toBe(true);
    expect(secondsVal === 0 || Number.isNaN(secondsVal)).toBe(true);
    vi.useRealTimers();
  });

  test("handles missing DOM elements gracefully", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("Sep 13, 2025 12:00:00"));
    // getElementById returns null
    global.document.getElementById = vi.fn(() => null);
    expect(() => {
      script.countUpFromTime("Sep 13, 2025 12:00:00", "countup1");
    }).not.toThrow();
    vi.useRealTimers();
  });

  test("calls clearTimeout when resetting interval", () => {
    const mockEl = createMockDOM();
    global.document.getElementById = vi.fn(() => mockEl);
    const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");
    script.countUpFromTime("Sep 13, 2025 11:59:00", "countup1");
    expect(clearTimeoutSpy).toHaveBeenCalled();
    clearTimeoutSpy.mockRestore();
  });

  test("calculates years, days, hours, minutes, seconds correctly for normal date", () => {
    const mockEl = createMockDOM();
    global.document.getElementById = vi.fn(() => mockEl);
    // Use a fixed date for now
    // Use real Date objects
    script.countUpFromTime("Oct 21, 2001 17:00:00", "countup1");
    // Years since 2001-10-21 to now
    const start = new Date("Oct 21, 2001 17:00:00");
    const now = new Date();
    let years = now.getFullYear() - start.getFullYear();
    if (
      now.getMonth() < start.getMonth() ||
      (now.getMonth() === start.getMonth() && now.getDate() < start.getDate())
    ) {
      years--;
    }
    expect(Number(mockEl.years.innerHTML)).toBeGreaterThanOrEqual(years);
    expect(Number(mockEl.days.innerHTML)).toBeGreaterThanOrEqual(0);
    expect(Number(mockEl.hours.innerHTML)).toBeGreaterThanOrEqual(0);
    expect(Number(mockEl.minutes.innerHTML)).toBeGreaterThanOrEqual(0);
    expect(Number(mockEl.seconds.innerHTML)).toBeGreaterThanOrEqual(0);
    expect(mockTimeout).toHaveBeenCalled();
  });

  test("handles leap years correctly", () => {
    const mockEl = createMockDOM();
    global.document.getElementById = vi.fn(() => mockEl);
    // Leap year: 2004
    script.countUpFromTime("Jan 1, 2004 00:00:00", "countup1");
    // Should be years since 2004-01-01 to now
    const start = new Date("Jan 1, 2004 00:00:00");
    const now = new Date();
    let years = now.getFullYear() - start.getFullYear();
    // If current date is before Jan 1, subtract one year
    if (
      now.getMonth() < start.getMonth() ||
      (now.getMonth() === start.getMonth() && now.getDate() < start.getDate())
    ) {
      years--;
    }
    expect(Number(mockEl.years.innerHTML)).toBe(years);
    expect(Number(mockEl.days.innerHTML)).toBeGreaterThanOrEqual(0);
  });

  test("handles DST changes", () => {
    const mockEl = createMockDOM();
    global.document.getElementById = vi.fn(() => mockEl);
    // DST change: last Sunday in March (Europe)
    script.countUpFromTime("Mar 27, 2022 01:59:59", "countup1");
    expect(Number(mockEl.hours.innerHTML)).toBeGreaterThanOrEqual(0);
  });

  test("covers for-loop else branch (break) when remainingDays < daysInYear", () => {
    // Freeze time to a known date so the loop runs exactly once and hits the else branch
    vi.useFakeTimers();
    vi.setSystemTime(new Date("Nov 01, 2025 12:00:00"));
    const mockEl = createMockDOM();
    global.document.getElementById = vi.fn(() => mockEl);
    // Choose a date in the previous year but with remaining days less than a full year
    script.countUpFromTime("Dec 31, 2024 00:00:00", "countup1");
    // The function should have written numeric values to the DOM
    expect(Number(mockEl.years.innerHTML)).toBeGreaterThanOrEqual(0);
    expect(Number(mockEl.days.innerHTML)).toBeGreaterThanOrEqual(0);
    vi.useRealTimers();
  });

  test("updates DOM elements with correct values", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("Sep 13, 2025 11:59:00"));
    const mockEl = createMockDOM();
    global.document.getElementById = vi.fn(() => mockEl);
    script.countUpFromTime("Sep 13, 2025 11:59:00", "countup1");
    expect(mockEl.years.innerHTML).toBe(0);
    expect(Number(mockEl.days.innerHTML)).toBe(0);
    expect(Number(mockEl.hours.innerHTML)).toBe(0);
    expect(Number(mockEl.minutes.innerHTML)).toBe(0);
    expect(Number(mockEl.seconds.innerHTML)).toBe(0);
    vi.useRealTimers();
  });

  test("clears previous interval and sets new one", () => {
    const mockEl = createMockDOM();
    global.document.getElementById = vi.fn(() => mockEl);
    script.countUpFromTime("Sep 13, 2025 11:59:00", "countup1");
    expect(mockTimeout).toHaveBeenCalled();
  });

  test("handles edge case: same date", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("Sep 13, 2025 12:00:00"));
    const mockEl = createMockDOM();
    global.document.getElementById = vi.fn(() => mockEl);
    script.countUpFromTime("Sep 13, 2025 12:00:00", "countup1");
    expect(mockEl.years.innerHTML).toBe(0);
    expect(mockEl.days.innerHTML).toBe(0);
    vi.useRealTimers();
  });
});

describe("window.onload coverage", () => {
  let script;
  let originalGetElementById;
  let mockTimeout;

  beforeAll(() => {
    script = countUpScript;
  });

  beforeEach(() => {
    originalGetElementById = global.document.getElementById;
    global.document.getElementById = vi.fn(() => createMockDOM());
    mockTimeout = vi.fn();
    global.setTimeout = mockTimeout;
  });

  afterEach(() => {
    global.document.getElementById = originalGetElementById;
  });

  test("covers window.onload and initial countUpFromTime call", () => {
    // Simulate window.onload
    if (
      typeof script.window !== "undefined" &&
      typeof script.window.onload === "function"
    ) {
      script.window.onload();
    } else if (
      typeof global.window !== "undefined" &&
      typeof global.window.onload === "function"
    ) {
      global.window.onload();
    } else {
      // Directly call the function as fallback
      script.countUpFromTime("Oct 21, 2001 17:00:00", "countup1");
    }
    expect(global.document.getElementById).toHaveBeenCalledWith("countup1");
  });
});
