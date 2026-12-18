describe("Proveedores", () => {
  beforeEach(() => {
    cy.visit("/dashboard/proveedores");
    cy.wait(500);
  });

  it("should display proveedores list", () => {
    cy.contains("Proveedores").should("be.visible");
    cy.get("table").should("be.visible");
  });

  it("should create new proveedor via API", () => {
    cy.request("POST", "/api/suppliers", {
      name: `Proveedor Cypress ${Date.now()}`,
      nif: "B11223344",
      contact: "Juan Cypress",
      deliveryDays: 7,
      email: "cypress@proveedor.com",
      phone: "600112233",
      address: "Calle Cypress 123"
    });
    cy.reload();
    cy.contains("Proveedor Cypress").should("be.visible");
  });

  it("should expand proveedor row", () => {
    // Click row to expand
    cy.get("table tbody tr").first().click();
    // Should have expanded row (second row after click)
    cy.get("table tbody tr").should("have.length.at.least", 2);
  });

  it("should edit proveedor via API", () => {
    cy.request("GET", "/api/suppliers").then((res) => {
      const suppliers = res.body.suppliers || res.body;
      const supplier = suppliers.find((s: any) => s.name.includes("Proveedor Cypress")) || suppliers[0];
      if (supplier) {
        cy.request("PATCH", `/api/suppliers/${supplier.id}`, {
          name: "Proveedor Editado Cypress",
          nif: supplier.nif,
          contact: supplier.contact,
          deliveryDays: supplier.deliveryDays,
          email: supplier.email,
          phone: supplier.phone,
          address: supplier.address
        });
        cy.reload();
        cy.contains("Proveedor Editado Cypress").should("be.visible");
      }
    });
  });

  it("should have action buttons in table", () => {
    cy.get("table tbody tr").first().within(() => {
      cy.get('button[title="Editar"]').should("exist");
      cy.get('button[title="Ver detalle"]').should("exist");
      cy.get('button[title="Eliminar"]').should("exist");
    });
  });
});

export {};