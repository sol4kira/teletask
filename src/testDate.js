import { parseTaskDate } from "./utils/parse-task-date.js";

const testDates = [
"5 Dec 2026	07:00" ,
"5 Dec 2026 14:00",
"5 Dec 2026 25:00",
"31 Feb 2026",
"5 Dec 2026 14:75"
];

for (const input of testDates) {
    const result = parseTaskDate(input);

    console.log(input, "=>", result);
}

const date = parseTaskDate("5 Dec 2026");

console.log(
    date.toLocaleString("en-GB", {
        timeZone: "Africa/Addis_Ababa"
    })
);