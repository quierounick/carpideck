describe("Corte 2D", () => {
  beforeEach(() => {
    cy.visit("/dashboard/corte");
    cy.wait(500);
  });

  it("should display corte 2D page", () => {
    cy.contains("Corte 2D / Nesting").should("be.visible");
  });

  it("should add pieces and optimize", () => {
    // Wait for materials to load
    cy.wait(1000);

    // Modify first piece (already has default pieces)
    cy.get('input[placeholder="Nombre"]').first().clear().type("Pieza A");
    cy.get('input[placeholder="Ancho"]').first().clear().type("600");
    cy.get('input[placeholder="Alto"]').first().clear().type("400");
    cy.get('input[placeholder="Cant."]').first().clear().type("5");

    // Select material for first piece
    cy.get('[role="combobox"]').first().click({ force: true });
    cy.get('[role="option"]').first().click({ force: true });

    // Add second piece
    cy.contains("Añadir").click();
    cy.get('input[placeholder="Nombre"]').last().clear().type("Pieza B");
    cy.get('input[placeholder="Ancho"]').last().clear().type("800");
    cy.get('input[placeholder="Alto"]').last().clear().type("300");
    cy.get('input[placeholder="Cant."]').last().clear().type("3");
    cy.get('[role="combobox"]').eq(1).click({ force: true });
    cy.get('[role="option"]').first().click({ force: true });

    // Optimize
    cy.contains("Optimizar corte").click();
    cy.waitForToast("Optimización completada", 15000);

    // Verify results
    cy.contains("Eficiencia").should("be.visible");
    cy.contains("Tableros").should("be.visible");
  });

  it("should preview cutting plan", () => {
    cy.contains("Optimizar corte").click();
    cy.waitForToast("Optimización completada", 15000);

    // Click preview
    cy.contains("Vista previa").click();
    cy.contains("Vista previa del despiece").should("be.visible");
    cy.get("svg").should("be.visible");
  });

  it("should download cutting plan PDF", () => {
    cy.contains("Optimizar corte").click();
    cy.waitForToast("Optimización completada", 15000);

    cy.contains("PDF").click();
    cy.waitForToast("PDF generado");
  });

  it("should show history of cutting plans", () => {
    cy.contains("Historial").click();
    cy.contains("Historial de planes de corte").should("be.visible");
  });
});

export {};