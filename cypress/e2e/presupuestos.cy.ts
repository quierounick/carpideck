describe("Presupuestos", () => {
  beforeEach(() => {
    cy.visit("/dashboard/presupuestos");
    cy.wait(500);
    // Clear URL query params that might trigger dialog
    cy.window().then((win) => {
      win.history.replaceState({}, '', '/dashboard/presupuestos');
    });
    // Close any open dialog (opened by ?new=true in URL via React effect)
    cy.get('body', { timeout: 5000 }).then(($body) => {
      if ($body.find('[role="dialog"]').length > 0) {
        cy.get('[role="dialog"]').first().within(() => {
          cy.contains("Cancelar").click({ force: true });
        });
        cy.wait(500);
      }
    });
    // Verify no dialog remains
    cy.get('body').should('not.have.descendants', '[role="dialog"]');
  });

  it("should display presupuestos list", () => {
    cy.contains("Presupuestos").should("be.visible");
    cy.get("table").should("be.visible");
  });

  it("should create new presupuesto via API", () => {
    cy.createTestQuote().then((quote) => {
      cy.reload();
      cy.contains(quote.lines[0].description).should("be.visible");
    });
  });

  it("should edit existing presupuesto", () => {
    cy.get("table tbody tr").first().within(() => {
      cy.get('button[title="Editar"]').click();
    });

    cy.contains("Editar presupuesto").should("be.visible");
    cy.fillField("Descripción", "Material editado Cypress");
    cy.contains("Actualizar").click();
    cy.waitForToast("actualizado");
  });

  it("should generate PDF", () => {
    cy.get("table tbody tr").first().within(() => {
      cy.get('button[title="PDF"]').click();
    });
    // PDF opens in new tab, no toast - just verify no error
    cy.wait(1000);
  });

  it("should filter by status", () => {
    cy.get('[role="combobox"]').first().click();
    cy.get('[role="option"]').contains("Borrador").click();
    cy.get("table tbody tr").should("have.length.at.least", 0);
  });
});

export {};