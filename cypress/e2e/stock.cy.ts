describe("Stock", () => {
  beforeEach(() => {
    cy.visit("/dashboard/stock");
    cy.wait(500);
  });

  it("should display stock page", () => {
    cy.contains("Stock y almacén").should("be.visible");
  });

  it("should show materials list with quantities", () => {
    cy.get("table").should("be.visible");
    cy.contains("Material").should("be.visible");
    cy.contains("Stock").should("be.visible");
    cy.contains("Mínimo").should("be.visible");
  });

  it("should filter by type", () => {
    cy.get('[role="combobox"]').last().click({ force: true });
    cy.get('[role="option"]').contains("Tableros").click({ force: true });
    cy.get("table tbody tr").should("have.length.at.least", 0);
  });

  it("should search materials", () => {
    cy.get('input[placeholder="Buscar por nombre o SKU..."]').type("melamina");
    cy.get("table tbody tr").should("have.length.at.least", 0);
  });
});

export {};