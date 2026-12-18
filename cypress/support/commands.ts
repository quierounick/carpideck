/// <reference types="cypress" />

// Login command - debug version with console logging
Cypress.Commands.add("login", (email = "admin@carpideck.com", password = "admin123") => {
  cy.session([email, password], () => {
    cy.visit("/login");
    
    // Log console errors
    cy.on("window:console", (msg) => {
      if (msg.type() === "error") {
        cy.log("CONSOLE ERROR:", msg.text());
      }
    });
    
    cy.get('#email').clear().type(email);
    cy.get('#password').clear().type(password);
    cy.get('button[type="submit"]').click();
    
    // Wait for navigation - NextAuth v5 uses client-side router.push
    cy.url().should("include", "/dashboard", { timeout: 30000 });
    cy.contains("Dashboard").should("be.visible", { timeout: 15000 });
    cy.wait("@sessionCheck");
  });
});

// Login via session cookie (stable, fast, no UI flakiness)
Cypress.Commands.add("loginViaCookie", () => {
  // Use cy.session to login once and reuse cookie across tests
  cy.session("carpideck-auth", () => {
    cy.visit("/login");
    cy.get('#email').clear().type("admin@carpideck.com");
    cy.get('#password').clear().type("admin123");
    cy.get('button[type="submit"]').click();
    // Wait for navigation to dashboard
    cy.url().should("include", "/dashboard", { timeout: 30000 });
    cy.contains("Dashboard").should("be.visible", { timeout: 15000 });
  }, {
    // Disable cache for debugging - re-login each test run
    cacheAcrossSpecs: false,
    validate: () => {
      // Validate session is still valid by checking for dashboard access
      cy.getCookie("carpideck.session").should("exist");
    }
  });
});

// Ensure user is logged in (uses cookie-based auth for stability)
Cypress.Commands.add("ensureLoggedIn", () => {
  cy.loginViaCookie();
  cy.visit("/dashboard");
  cy.contains("Dashboard").should("be.visible", { timeout: 10000 });
});

// Get by data-testid
Cypress.Commands.add("getByTestId", (dataTestId: string) => {
  return cy.get(`[data-testid="${dataTestId}"]`);
});

// Navigate to dashboard section
Cypress.Commands.add("goTo", (section: string) => {
  cy.visit(`/dashboard/${section}`);
  cy.wait(500);
});

// Fill form field
Cypress.Commands.add("fillField", (label: string, value: string) => {
  cy.contains("label", label).parent().find("input, textarea, select").clear().type(value);
});

// Select from combobox (Radix Select)
Cypress.Commands.add("selectOption", (label: string, value: string) => {
  cy.contains("label", label).parent().find('[role="combobox"]').click();
  cy.get('[role="option"]').contains(value).click();
});

// Wait for toast
Cypress.Commands.add("waitForToast", (message: string) => {
  cy.contains('[role="status"]', message, { timeout: 5000 }).should("be.visible");
});

// Create test client via API
Cypress.Commands.add("createTestClient", (clientData = {}) => {
  const defaultClient = {
    name: `Cliente Test ${Date.now()}`,
    nif: "B12345678",
    email: "test@cliente.com",
    phone: "600123456",
    workAddress: "Calle Test 123",
    notes: "Cliente de prueba",
    ...clientData,
  };
  return cy.request("POST", "/api/clients", defaultClient).then((res) => res.body);
});

// Create test quote via API
Cypress.Commands.add("createTestQuote", (quoteData = {}) => {
  return cy.request("GET", "/api/clients?limit=1").then((res) => {
    const clientId = res.body.clients?.[0]?.id || res.body[0]?.id;
    const defaultQuote = {
      clientId,
      date: new Date().toISOString().split("T")[0],
      validUntil: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
      conditions: "Condiciones de prueba",
      vatRate: 21,
      lines: [
        { type: "MATERIAL", description: "Material test", quantity: 1, unit: "UD", unitPrice: 100 },
        { type: "MANO_OBRA", description: "Mano de obra test", quantity: 2, unit: "HORA", unitPrice: 50 },
      ],
      ...quoteData,
    };
    return cy.request("POST", "/api/quotes", defaultQuote).then((res) => res.body);
  });
});

// Create test project via API
Cypress.Commands.add("createTestProject", (projectData = {}) => {
  return cy.request("GET", "/api/clients?limit=1").then((res) => {
    const clientId = res.body.clients?.[0]?.id || res.body[0]?.id;
    const defaultProject = {
      clientId,
      name: `Proyecto Test ${Date.now()}`,
      description: "Proyecto de prueba",
      dueDate: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
      ...projectData,
    };
    return cy.request("POST", "/api/projects", defaultProject).then((res) => res.body);
  });
});

// Create test supplier via API
Cypress.Commands.add("createTestSupplier", (supplierData = {}) => {
  const defaultSupplier = {
    name: `Proveedor Test ${Date.now()}`,
    nif: "B87654321",
    email: "test@proveedor.com",
    phone: "600654321",
    address: "Calle Proveedor 456",
    ...supplierData,
  };
  return cy.request("POST", "/api/suppliers", defaultSupplier).then((res) => res.body);
});

// Create test quote via API
Cypress.Commands.add("createTestQuote", (quoteData = {}) => {
  return cy.request("GET", "/api/clients?limit=1").then((res) => {
    const clientId = res.body.clients?.[0]?.id || res.body[0]?.id;
    const defaultQuote = {
      clientId,
      date: new Date().toISOString().split("T")[0],
      validUntil: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
      lines: [
        {
          description: `Material test Cypress ${Date.now()}`,
          quantity: 2,
          unitPrice: 150,
          type: "MATERIAL"
        }
      ],
      ...quoteData,
    };
    return cy.request({
      method: "POST",
      url: "/api/quotes",
      body: defaultQuote,
      failOnStatusCode: false
    }).then((res) => {
      if (res.status !== 201) {
        throw new Error(`API failed with status ${res.status}: ${JSON.stringify(res.body)}`);
      }
      return cy.wrap(res.body);
    });
  });
});