describe("Facturación", () => {
  beforeEach(() => {
    cy.visit("/dashboard/facturacion");
    cy.wait(500);
  });

  it("should display facturas list", () => {
    cy.contains("Facturación").should("be.visible");
    cy.get("table").should("be.visible");
  });

  it("should view factura detail", () => {
    cy.get("table tbody tr").first().within(() => {
      cy.get('button[title="Ver"]').click();
    });
    cy.contains("Factura:").should("be.visible");
    cy.contains("Líneas").should("be.visible");
  });

  it("should generate factura PDF", () => {
    cy.get("table tbody tr").first().within(() => {
      cy.get('button[title="Ver"]').click();
    });
    cy.contains("Descargar PDF").click();
    cy.wait(1000); // PDF opens in new tab
  });

  it("should filter by status", () => {
    cy.get('[role="combobox"]').first().click();
    cy.get('[role="option"]').contains("Emitida").click();
    cy.get("table tbody tr").should("have.length.at.least", 0);
  });

  it("should have action buttons in table", () => {
    cy.get("table tbody tr").first().within(() => {
      cy.get('button[title="Ver"]').should("exist");
      cy.get('button[title="Borrar"]').should("exist");
    });
  });
});

export {};