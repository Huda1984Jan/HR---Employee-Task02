sap.ui.define(
  ["sap/ui/core/format/NumberFormat", "sap/ui/core/format/DateFormat"],
  function (NumberFormat, DateFormat) {
    "use strict";

    var oCurrencyFormat = NumberFormat.getCurrencyInstance({
      currencyCode: false,
      minFractionDigits: 2,
      maxFractionDigits: 2,
    });

    var oDateFormat = DateFormat.getDateInstance({
      pattern: "MMMM d, yyyy",
    });

    return {
      // Return the state color for each employee status
      formatStatusState: function (sStatus) {
        switch (sStatus) {
          case "Active":
            return "Success";
          case "On Leave":
            return "Warning";
          case "Resigned":
            return "Error";
          default:
            return "None";
        }
      },

      // Format salary with SAR exactly once
      formatSalary: function (vSalary) {
        console.log("Raw Salary:", vSalary);
        if (vSalary === null || vSalary === undefined || vSalary === "") {
          return "";
        }

        return oCurrencyFormat.format(Number(vSalary), "SAR");
      },

      // Convert employee name to avatar initials
      formatInitials: function (sName) {
        if (!sName) {
          return "";
        }

        return String(sName)
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map(function (sPart) {
            return sPart.charAt(0).toUpperCase();
          })
          .join("");
      },

      // Format ISO date (yyyy-MM-dd) for display
      formatDate: function (sDate) {
        if (!sDate) {
          return "";
        }

        var oDate = new Date(sDate + "T00:00:00");
        if (isNaN(oDate.getTime())) {
          return sDate;
        }

        return oDateFormat.format(oDate);
      },
    };
  },
);
