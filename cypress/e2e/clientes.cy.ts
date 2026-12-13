describe("Clientes", () => {
  beforeEach(() => {
    cy.visit("/dashboard/clientes");
    cy.wait(500);
  });

  it("should display clientes list", () => {
    cy.contains("Clientes").should("be.visible");
    cy.get("table").should("be.visible");
  });

  it("should create new cliente", () => {
    cy.contains("Añadir cliente").click();
    cy.contains("Nuevo cliente").should("be.visible");

    cy.fillField("Nombre", `Cliente Cypress ${Date.now()}`);
    cy.fillField("NIF", "B99887766");
    cy.fillField("Email", "cypress@cliente.com");
    cy.fillField("Teléfono", "600998877");
    cy.fillField("Dirección", "Calle Cliente 456");
    cy.fillField("Notas", "Cliente de prueba Cypress");

    cy.contains("Crear").click();
    cy.waitForToast("creado");
    cy.contains("Cliente Cypress").should("be.visible");
  });

  it("should edit cliente", () => {
    cy.get("table tbody tr").first().within(() => {
      cy.get('button[title="Editar"]').click();
    });
    cy.contains("Editar cliente").should("be.visible");
    cy.fillField("Nombre", "Cliente Editado Cypress");
    cy.contains("Guardar").click();
    cy.waitForToast("actualizado");
  });

  it("should delete cliente", () => {
    cy.get("table tbody tr").first().within(() => {
      cy.get('button[title="Eliminar"]').click();
    });
    cy.on("window:confirm", () => true);
    cy.waitForToast("eliminado");
  });

  it("should have action buttons in table", () => {
    cy.get("table tbody tr").first().within(() => {
      cy.get('button[title="Editar"]').should("exist");
      cy.get('button[title="Eliminar"]').should("exist");
    });
  });
});

export {};