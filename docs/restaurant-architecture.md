# Arquitectura inicial de NexoRest

NexoRest parte de autenticación, permisos, sucursales, productos, unidades de medida, inventario, ventas, facturación, caja, clientes, reportes, auditoría, respaldos e instalador local de NexoPOS.

## Dominios nuevos

- `floor-plans`: salones, áreas y distribución visual.
- `tables`: mesas, capacidad, estado, unión y traslado.
- `orders`: comandas, líneas, tiempos y cuenta abierta.
- `kitchen`: estaciones de cocina/bar y pantalla de preparación.
- `menu-modifiers`: tamaños, términos, extras y observaciones estructuradas.
- `service-staff`: meseros, asignaciones y turnos.
- `reservations`: reservas, clientes, horarios y confirmaciones.
- `tips`: propinas, distribución y liquidación.
- `service-modes`: consumo en mesa, para llevar y entrega.

## Principios de integración

1. Una comanda no afecta caja hasta facturarse.
2. El inventario se descuenta mediante recetas o productos configurados.
3. La factura y los pagos reutilizan el núcleo financiero existente.
4. Toda acción sensible conserva permisos y auditoría.
5. Los dominios se implementarán mediante migraciones compatibles con instalaciones existentes.
