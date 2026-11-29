import type { FaqRow, PolicyRow } from "./types";

/*
 * Practicals rows, confirmed by the hosts on 2026-11-28 (none is marked
 * `tbc` any more; set it back to true on a row to show the dashed
 * "to confirm" marker if something changes and needs checking).
 */
export const policies: PolicyRow[] = [
  {
    term: "Check-in",
    detail:
      "From 4:00 pm, self check-in with a keypad code sent the morning of arrival. Early check-in from 2:00 pm is $50, on request, and only when the calendar allows.",
    tbc: false,
  },
  {
    term: "Check-out",
    detail:
      "By 10:00 am. Late check-out to 1:00 pm is $50, on request, and only when the calendar allows.",
    tbc: false,
  },
  {
    term: "Cleaning",
    detail:
      "One flat cleaning fee per stay, shown at booking. No hidden chore list on departure.",
    tbc: false,
  },
  {
    term: "Pets",
    detail: "Welcome. Pet fee per stay, shown at booking.",
    tbc: false,
  },
  {
    term: "Cancellation",
    detail: "Full refund up to 14 days before arrival; 50% up to 7 days.",
    tbc: false,
  },
  {
    term: "Questions",
    detail:
      "A real person answers — our Airbnb response rate is 100%, typically within the hour.",
    tbc: false,
  },
];

/*
 * Direct-booking questions under "Booking direct". The payment / checkout
 * flow question is held back until the hosts write it, and the security
 * deposit question was removed (2026-11-28); add rows back here when ready.
 */
export const faqs: FaqRow[] = [
  {
    question: "What is the cancellation policy for direct bookings?",
    answer:
      "The same as booking anywhere else: a full refund up to 14 days before arrival, and 50% up to 7 days before.",
    tbc: false,
  },
];
