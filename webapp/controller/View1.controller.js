sap.ui.define(
  [
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/m/MessageToast",
    "com/huda/training/counterapp/model/formatter",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
  ],
  function (
    Controller,
    JSONModel,
    Filter,
    FilterOperator,
    Sorter,
    MessageToast,
    formatter,
    Fragment,
    MessageBox,
  ) {
    "use strict";

    return Controller.extend("com.huda.training.counterapp.controller.View1", {
      formatter: formatter,
      // Flag to indicate if the edit mode is active
      _bEditMode: false,
      _sEditingEmployeeId: null,

      onInit: function () {
        this._searchQuery = "";
        this._departmentKey = "ALL";
        this._sortDescending = false;

        // Main employees model
        this._oEmployeeModel = new JSONModel();
        this.getView().setModel(this._oEmployeeModel, "employees");

        // Selected employee details
        this._oSelectedModel = new JSONModel({});
        this.getView().setModel(this._oSelectedModel, "selected");

        // Dashboard counters and sort icon
        this._oDashboardModel = new JSONModel({
          totalEmployees: 0,
          activeEmployees: 0,
          onLeaveEmployees: 0,
          visibleEmployees: 0,
          sortIcon: "sap-icon://sort-ascending",
        });
        this.getView().setModel(this._oDashboardModel, "dashboard");

        // Employees who are currently on leave
        this._oOnLeaveModel = new JSONModel({ employees: [] });
        this.getView().setModel(this._oOnLeaveModel, "onLeave");

        // Attach events before starting the asynchronous request
        this._oEmployeeModel.attachRequestCompleted(
          this._onEmployeesLoaded,
          this,
        );

        this._oEmployeeModel.attachRequestFailed(
          this._onEmployeesLoadFailed,
          this,
        );

        var sPath = sap.ui.require.toUrl(
          "com/huda/training/counterapp/model/employees.json",
        );

        this._oEmployeeModel.loadData(sPath);
      },

      _onEmployeesLoaded: function () {
        this._refreshDashboardData();
        this._applyTableSettings();
        console.log(
          "Employees loaded:",
          this._oEmployeeModel.getProperty("/employees"),
        );
      },

      _onEmployeesLoadFailed: function () {
        MessageToast.show("Unable to load employee data.");
        console.error("Failed to load employees.json");
      },

      _getEmployees: function () {
        return this._oEmployeeModel.getProperty("/employees") || [];
      },

      _refreshDashboardData: function () {
        var aEmployees = this._getEmployees();

        var aOnLeave = aEmployees.filter(function (oEmployee) {
          return oEmployee.Status === "On Leave";
        });

        this._oOnLeaveModel.setProperty("/employees", aOnLeave);

        this._updateDashboardCounters();
      },

      _updateDashboardCounters: function () {
        var aEmployees = this._getEmployees();
        var iActive = aEmployees.filter(function (oEmployee) {
          return oEmployee.Status === "Active";
        }).length;
        var iOnLeave = aEmployees.filter(function (oEmployee) {
          return oEmployee.Status === "On Leave";
        }).length;

        var aVisible = aEmployees.filter(
          this._matchesCurrentFilters.bind(this),
        );

        this._oDashboardModel.setData({
          totalEmployees: aEmployees.length,
          activeEmployees: iActive,
          onLeaveEmployees: iOnLeave,
          visibleEmployees: aVisible.length,
          sortIcon: this._sortDescending
            ? "sap-icon://sort-descending"
            : "sap-icon://sort-ascending",
        });
      },

      _matchesCurrentFilters: function (oEmployee) {
        var sQuery = (this._searchQuery || "").trim().toLowerCase();
        var bMatchesSearch =
          !sQuery ||
          [
            oEmployee.Name,
            oEmployee.ID,
            oEmployee.Department,
            oEmployee.Role,
          ].some(function (sValue) {
            return (
              String(sValue || "")
                .toLowerCase()
                .indexOf(sQuery) !== -1
            );
          });

        var bMatchesDepartment =
          this._departmentKey === "ALL" ||
          oEmployee.Department === this._departmentKey;

        return bMatchesSearch && bMatchesDepartment;
      },

      _applyTableSettings: function () {
        var oTable = this.byId("employeeTable");
        var oBinding = oTable && oTable.getBinding("items");

        if (!oBinding) {
          return;
        }

        // Group by Department, then sort employees by Name
        oBinding.sort([
          new Sorter("Department", false, true),
          new Sorter("Name", this._sortDescending),
        ]);

        this._applyFilters();
      },

      _applyFilters: function () {
        var oTable = this.byId("employeeTable");
        var oBinding = oTable && oTable.getBinding("items");

        if (!oBinding) {
          return;
        }

        var aFilters = [];

        if (this._searchQuery) {
          aFilters.push(
            new Filter({
              filters: [
                new Filter("Name", FilterOperator.Contains, this._searchQuery),
                new Filter("ID", FilterOperator.Contains, this._searchQuery),
                new Filter(
                  "Department",
                  FilterOperator.Contains,
                  this._searchQuery,
                ),
                new Filter("Role", FilterOperator.Contains, this._searchQuery),
              ],
              and: false,
            }),
          );
        }

        if (this._departmentKey && this._departmentKey !== "ALL") {
          aFilters.push(
            new Filter("Department", FilterOperator.EQ, this._departmentKey),
          );
        }

        oBinding.filter(aFilters);
        this._updateDashboardCounters();
      },

      onSearch: function (oEvent) {
        this._searchQuery =
          oEvent.getParameter("newValue") || oEvent.getParameter("query") || "";

        this._applyFilters();
      },

      onDepartmentChange: function (oEvent) {
        this._departmentKey = oEvent.getSource().getSelectedKey() || "ALL";
        this._applyFilters();
      },

      onSortToggle: function () {
        this._sortDescending = !this._sortDescending;
        this._applyTableSettings();
        this._updateDashboardCounters();

        MessageToast.show(
          this._sortDescending
            ? "Sorted by name: descending"
            : "Sorted by name: ascending",
        );
      },
      onLanguageChange: function (oEvent) {
        var sLanguage = oEvent.getSource().getSelectedKey();

        var sUrl = new URL(window.location.href);
        sUrl.searchParams.set("sap-ui-language", sLanguage);

        window.location.href = sUrl.toString();
      },
      // Open the Add Employee dialog
      onOpenAddDialog: function () {
        var oView = this.getView();
        var that = this;

        if (!this._pAddEmployeeDialog) {
          this._pAddEmployeeDialog = Fragment.load({
            id: oView.getId(),
            name: "com.huda.training.counterapp.view.fragments.AddEmployee",
            controller: this,
          }).then(function (oDialog) {
            oView.addDependent(oDialog);
            return oDialog;
          });
        }

        this._pAddEmployeeDialog
          .then(function (oDialog) {
            that.onClearForm();
            oDialog.open();
          })
          .catch(function (error) {
            console.error("Failed to load Add Employee dialog:", error);
          });
      },
      // Close the Add Employee dialog
      onCloseAddDialog: function () {
        this.byId("addEmployeeDialog").close();
      },

      // Handle the Edit Employee action
      onEditEmployee: function () {
        var oEmployee = this._oSelectedModel.getData();
        var that = this;

        if (!oEmployee || !oEmployee.ID) {
          MessageToast.show("Please select an employee first.");
          return;
        }

        this._bEditMode = true;
        this._sEditingEmployeeId = oEmployee.ID;

        // Open the existing dialog
        this.onOpenAddDialog();

        // Wait until the dialog is loaded
        this._pAddEmployeeDialog
          .then(function (oDialog) {
            // Fill form with selected employee data
            that.byId("newEmployeeName").setValue(oEmployee.Name || "");
            that.byId("newEmployeeEmail").setValue(oEmployee.Email || "");

            that
              .byId("newEmployeeDepartment")
              .setSelectedKey(oEmployee.Department || "");

            that.byId("newEmployeeRole").setValue(oEmployee.Role || "");
            that.byId("newEmployeeLocation").setValue(oEmployee.Location || "");

            that
              .byId("newEmployeeSalary")
              .setValue(String(oEmployee.Salary || ""));

            // Change dialog appearance to Edit mode
            oDialog.setTitle("Edit Employee");
            oDialog.getBeginButton().setText("Update Employee");
          })
          .catch(function (error) {
            console.error("Error opening Edit Employee:", error);
          });
      },
      // Update existing employee
      onUpdateEmployee: function () {
        var oEmployee = this._oSelectedModel.getData();

        var sName = this.byId("newEmployeeName").getValue().trim();
        var sEmail = this.byId("newEmployeeEmail").getValue().trim();
        var sDepartment = this.byId("newEmployeeDepartment").getSelectedKey();
        var sRole = this.byId("newEmployeeRole").getValue().trim();
        var sLocation = this.byId("newEmployeeLocation").getValue().trim();
        var sSalaryText = this.byId("newEmployeeSalary").getValue().trim();
        var fSalary = Number(sSalaryText);

        var bValid = true;

        bValid =
          this._setInputState(this.byId("newEmployeeName"), !!sName) && bValid;

        bValid =
          this._setInputState(
            this.byId("newEmployeeEmail"),
            !!sEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sEmail),
          ) && bValid;

        bValid =
          this._setSelectState(
            this.byId("newEmployeeDepartment"),
            !!sDepartment,
          ) && bValid;

        bValid =
          this._setInputState(this.byId("newEmployeeRole"), !!sRole) && bValid;
        bValid =
          this._setInputState(this.byId("newEmployeeLocation"), !!sLocation) &&
          bValid;

        bValid =
          this._setInputState(
            this.byId("newEmployeeSalary"),
            !!sSalaryText && Number.isFinite(fSalary) && fSalary > 0,
          ) && bValid;

        if (!bValid) {
          MessageToast.show("Please complete all required fields correctly.");
          return;
        }

        var aEmployees = this._getEmployees();

        var iIndex = aEmployees.findIndex(
          function (oItem) {
            return oItem.ID === this._sEditingEmployeeId;
          }.bind(this),
        );

        if (iIndex === -1) {
          MessageToast.show("Employee not found.");
          return;
        }

        var oUpdatedEmployee = Object.assign({}, aEmployees[iIndex], {
          Name: sName,
          Email: sEmail,
          Department: sDepartment,
          Role: sRole,
          Location: sLocation,
          Salary: fSalary,
          Status: this.byId("activeFromToday").getSelected()
            ? "Active"
            : "On Leave",
        });

        aEmployees[iIndex] = oUpdatedEmployee;

        this._oEmployeeModel.setProperty("/employees", aEmployees);

        this._oSelectedModel.setData(Object.assign({}, oUpdatedEmployee));

        this._refreshDashboardData();
        this._applyTableSettings();

        this._bEditMode = false;
        this._sEditingEmployeeId = null;

        this.onClearForm();
        this.byId("addEmployeeDialog").close();

        MessageToast.show(
          "Employee " + oUpdatedEmployee.ID + " updated successfully.",
        );
      },

      // Delete one or multiple selected employees
      onDeleteEmployee: function () {
        var oTable = this.byId("employeeTable");
        var aSelectedItems = oTable.getSelectedItems();

        if (aSelectedItems.length === 0) {
          MessageToast.show("Please select at least one employee.");
          return;
        }

        // Use employee IDs instead of row indexes.
        var aSelectedIDs = aSelectedItems
          .map(function (oItem) {
            var oContext = oItem.getBindingContext("employees");
            return oContext ? oContext.getProperty("ID") : null;
          })
          .filter(Boolean);

        if (aSelectedIDs.length === 0) {
          MessageToast.show("No valid employees selected.");
          return;
        }

        var that = this;

        MessageBox.confirm(
          "Are you sure you want to delete " +
            aSelectedIDs.length +
            " selected employee(s)?",
          {
            title: "Confirm Delete",
            onClose: function (sAction) {
              if (sAction !== MessageBox.Action.OK) {
                return;
              }

              var aEmployees = that._getEmployees();
              var aUpdatedEmployees = aEmployees.filter(function (oEmployee) {
                return aSelectedIDs.indexOf(oEmployee.ID) === -1;
              });

              that._oEmployeeModel.setProperty("/employees", aUpdatedEmployees);
              that._oSelectedModel.setData({});
              oTable.removeSelections(true);

              that._refreshDashboardData();
              that._applyTableSettings();

              that.byId("editButton").setEnabled(false);
              that.byId("delButton").setEnabled(false);

              MessageToast.show(
                aSelectedIDs.length + " employee(s) deleted successfully.",
              );
            },
          },
        );
      },

      // Refresh employee data from the JSON file
      onRefresh: function () {
        var sPath = sap.ui.require.toUrl(
          "com/huda/training/counterapp/model/employees.json",
        );

        this._oEmployeeModel.attachEventOnce(
          "requestCompleted",
          function (oEvent) {
            if (!oEvent.getParameter("success")) {
              MessageToast.show("Unable to load employee data.");
              console.error("Failed to load:", sPath);
              return;
            }

            this._oSelectedModel.setData({});
            this.byId("employeeTable").removeSelections(true);

            this._refreshDashboardData();
            this._applyTableSettings();

            MessageToast.show("Employee data refreshed successfully.");
          }.bind(this),
        );

        this._oEmployeeModel.loadData(sPath);
      },
      // Reset filters and sorting to default values
      onReset: function () {
        this._searchQuery = "";
        this._departmentKey = "ALL";
        this._sortDescending = false;

        this.byId("employeeSearch").setValue("");
        this.byId("departmentFilter").setSelectedKey("ALL");

        this._oSelectedModel.setData({});
        this._applyTableSettings();
        this._updateDashboardCounters();

        MessageToast.show("Filters and sorting have been reset.");
      },

      // Handle multiple employee selection
      onSelectionChange: function () {
        var oTable = this.byId("employeeTable");
        var aSelectedItems = oTable.getSelectedItems();

        // No employees selected
        if (aSelectedItems.length === 0) {
          this._oSelectedModel.setData({});
          this.byId("editButton").setEnabled(false);
          this.byId("delButton").setEnabled(false);
          return;
        }

        // Enable Delete for one or multiple employees
        this.byId("delButton").setEnabled(true);

        // Edit is allowed only when one employee is selected
        if (aSelectedItems.length === 1) {
          var oContext = aSelectedItems[0].getBindingContext("employees");

          if (oContext) {
            var oEmployee = Object.assign({}, oContext.getObject());

            this._oSelectedModel.setData(oEmployee);
            this.byId("editButton").setEnabled(true);
          }
        } else {
          // Multiple selection: disable Edit
          this._oSelectedModel.setData({});
          this.byId("editButton").setEnabled(false);
        }
      },

      // Add a new employee to the model
      onAddEmployee: function () {
        if (this._bEditMode) {
          this.onUpdateEmployee();
          return;
        }
        var oNameInput = this.byId("newEmployeeName");
        var oEmailInput = this.byId("newEmployeeEmail");
        var oDepartmentSelect = this.byId("newEmployeeDepartment");
        var oRoleInput = this.byId("newEmployeeRole");
        var oLocationInput = this.byId("newEmployeeLocation");
        var oSalaryInput = this.byId("newEmployeeSalary");
        var bActive = this.byId("activeFromToday").getSelected();

        var sName = oNameInput.getValue().trim();
        var sEmail = oEmailInput.getValue().trim();
        var sDepartment = oDepartmentSelect.getSelectedKey();
        var sRole = oRoleInput.getValue().trim();
        var sLocation = oLocationInput.getValue().trim();
        var sSalaryText = oSalaryInput.getValue().trim();
        var fSalary = Number(sSalaryText);

        var bValid = true;

        bValid = this._setInputState(oNameInput, !!sName) && bValid;
        bValid =
          this._setInputState(
            oEmailInput,
            !!sEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sEmail),
          ) && bValid;
        bValid =
          this._setSelectState(oDepartmentSelect, !!sDepartment) && bValid;
        bValid = this._setInputState(oRoleInput, !!sRole) && bValid;
        bValid = this._setInputState(oLocationInput, !!sLocation) && bValid;
        bValid =
          this._setInputState(
            oSalaryInput,
            !!sSalaryText && Number.isFinite(fSalary) && fSalary > 0,
          ) && bValid;

        if (!bValid) {
          MessageToast.show("Please complete all required fields correctly.");
          return;
        }

        var aEmployees = this._getEmployees();
        var oNewEmployee = {
          ID: this._generateNextEmployeeId(aEmployees),
          Name: sName,
          Department: sDepartment,
          Role: sRole,
          Email: sEmail,
          JoiningDate: this._getTodayAsISODate(),
          Salary: fSalary,
          Status: bActive ? "Active" : "On Leave",
          Location: sLocation,
        };

        aEmployees.push(oNewEmployee);
        this._oEmployeeModel.setProperty("/employees", aEmployees);

        // Refresh table, counters and On Leave panel
        this._refreshDashboardData();
        this._applyTableSettings();

        // Select the newly added employee in the details section
        this._oSelectedModel.setData(Object.assign({}, oNewEmployee));

        this.onClearForm();

        this.byId("addEmployeeDialog").close();

        MessageToast.show(
          "Employee " + oNewEmployee.ID + " added successfully.",
        );
      },

      _setInputState: function (oInput, bValid) {
        oInput.setValueState(bValid ? "None" : "Error");
        oInput.setValueStateText(
          bValid ? "" : "This field is required or invalid.",
        );
        return bValid;
      },

      _setSelectState: function (oSelect, bValid) {
        oSelect.setValueState(bValid ? "None" : "Error");
        oSelect.setValueStateText(bValid ? "" : "Please select a department.");
        return bValid;
      },

      _generateNextEmployeeId: function (aEmployees) {
        var iMaxId = aEmployees.reduce(function (iMax, oEmployee) {
          var aMatch = /^E(\d+)$/.exec(String(oEmployee.ID || ""));
          return aMatch ? Math.max(iMax, Number(aMatch[1])) : iMax;
        }, 0);

        return "E" + String(iMaxId + 1).padStart(3, "0");
      },

      _getTodayAsISODate: function () {
        var oToday = new Date();
        var iYear = oToday.getFullYear();
        var sMonth = String(oToday.getMonth() + 1).padStart(2, "0");
        var sDay = String(oToday.getDate()).padStart(2, "0");

        return iYear + "-" + sMonth + "-" + sDay;
      },

      onClearForm: function () {
        [
          "newEmployeeName",
          "newEmployeeEmail",
          "newEmployeeRole",
          "newEmployeeLocation",
          "newEmployeeSalary",
        ].forEach(function (sId) {
          var oInput = this.byId(sId);
          oInput.setValue("");
          oInput.setValueState("None");
          oInput.setValueStateText("");
        }, this);

        var oDepartment = this.byId("newEmployeeDepartment");
        oDepartment.setSelectedKey("");
        oDepartment.setValueState("None");
        oDepartment.setValueStateText("");

        this.byId("activeFromToday").setSelected(true);
      },
    });
  },
);
