BEGIN TRY

BEGIN TRAN;

-- CreateSchema
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = N'dbo') EXEC sp_executesql N'CREATE SCHEMA [dbo];';

-- CreateTable
CREATE TABLE [dbo].[Usuario] (
    [id] INT NOT NULL IDENTITY(1,1),
    [nombre] NVARCHAR(150) NOT NULL,
    [correo] NVARCHAR(255) NOT NULL,
    [contrasena] NVARCHAR(255) NOT NULL,
    [rol] NVARCHAR(20) NOT NULL CONSTRAINT [Usuario_rol_df] DEFAULT 'VENDEDOR',
    [activo] BIT NOT NULL CONSTRAINT [Usuario_activo_df] DEFAULT 1,
    [creadoEn] DATETIME2 NOT NULL CONSTRAINT [Usuario_creadoEn_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [Usuario_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Usuario_correo_key] UNIQUE NONCLUSTERED ([correo])
);

-- CreateTable
CREATE TABLE [dbo].[Categoria] (
    [id] INT NOT NULL IDENTITY(1,1),
    [nombre] NVARCHAR(150) NOT NULL,
    [descripcion] NVARCHAR(500) NOT NULL CONSTRAINT [Categoria_descripcion_df] DEFAULT '',
    CONSTRAINT [Categoria_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Categoria_nombre_key] UNIQUE NONCLUSTERED ([nombre])
);

-- CreateTable
CREATE TABLE [dbo].[Producto] (
    [id] INT NOT NULL IDENTITY(1,1),
    [codigo] NVARCHAR(50) NOT NULL,
    [nombre] NVARCHAR(200) NOT NULL,
    [precio] DECIMAL(18,2) NOT NULL,
    [costo] DECIMAL(18,2) NOT NULL CONSTRAINT [Producto_costo_df] DEFAULT 0,
    [stock] INT NOT NULL CONSTRAINT [Producto_stock_df] DEFAULT 0,
    [marca] NVARCHAR(100) NOT NULL CONSTRAINT [Producto_marca_df] DEFAULT '',
    [viscosidad] NVARCHAR(50) NOT NULL CONSTRAINT [Producto_viscosidad_df] DEFAULT '',
    [fechaVencimiento] DATETIME2,
    [idCategoria] INT NOT NULL,
    [stockMinimo] INT NOT NULL CONSTRAINT [Producto_stockMinimo_df] DEFAULT 5,
    [stockMaximo] INT NOT NULL CONSTRAINT [Producto_stockMaximo_df] DEFAULT 100,
    [unidadMedida] NVARCHAR(30) NOT NULL CONSTRAINT [Producto_unidadMedida_df] DEFAULT 'UNIDAD',
    [activo] BIT NOT NULL CONSTRAINT [Producto_activo_df] DEFAULT 1,
    [creadoEn] DATETIME2 NOT NULL CONSTRAINT [Producto_creadoEn_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [Producto_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Producto_codigo_key] UNIQUE NONCLUSTERED ([codigo])
);

-- CreateTable
CREATE TABLE [dbo].[MovimientoStock] (
    [id] INT NOT NULL IDENTITY(1,1),
    [fecha] DATETIME2 NOT NULL CONSTRAINT [MovimientoStock_fecha_df] DEFAULT CURRENT_TIMESTAMP,
    [tipoMovimiento] NVARCHAR(30) NOT NULL,
    [cantidad] INT NOT NULL,
    [stockAnterior] INT NOT NULL,
    [stockActual] INT NOT NULL,
    [motivo] NVARCHAR(300) NOT NULL CONSTRAINT [MovimientoStock_motivo_df] DEFAULT '',
    [idProducto] INT NOT NULL,
    [idUsuario] INT NOT NULL,
    [idCompra] INT,
    [idVenta] INT,
    CONSTRAINT [MovimientoStock_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[AlertaStock] (
    [id] INT NOT NULL IDENTITY(1,1),
    [fecha] DATETIME2 NOT NULL CONSTRAINT [AlertaStock_fecha_df] DEFAULT CURRENT_TIMESTAMP,
    [stockActual] INT NOT NULL,
    [stockMinimo] INT NOT NULL,
    [estado] NVARCHAR(20) NOT NULL CONSTRAINT [AlertaStock_estado_df] DEFAULT 'ACTIVA',
    [tipo] NVARCHAR(20) NOT NULL CONSTRAINT [AlertaStock_tipo_df] DEFAULT 'STOCK_BAJO',
    [idProducto] INT NOT NULL,
    CONSTRAINT [AlertaStock_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[HistorialPrecio] (
    [id] INT NOT NULL IDENTITY(1,1),
    [idProducto] INT NOT NULL,
    [tipo] NVARCHAR(20) NOT NULL,
    [precioAnterior] DECIMAL(18,2) NOT NULL,
    [precioNuevo] DECIMAL(18,2) NOT NULL,
    [fecha] DATETIME2 NOT NULL CONSTRAINT [HistorialPrecio_fecha_df] DEFAULT CURRENT_TIMESTAMP,
    [idUsuario] INT NOT NULL,
    CONSTRAINT [HistorialPrecio_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Proveedor] (
    [id] INT NOT NULL IDENTITY(1,1),
    [nombre] NVARCHAR(150) NOT NULL,
    [telefono] NVARCHAR(50) NOT NULL CONSTRAINT [Proveedor_telefono_df] DEFAULT '',
    [direccion] NVARCHAR(300) NOT NULL CONSTRAINT [Proveedor_direccion_df] DEFAULT '',
    [empresa] NVARCHAR(150) NOT NULL CONSTRAINT [Proveedor_empresa_df] DEFAULT '',
    [activo] BIT NOT NULL CONSTRAINT [Proveedor_activo_df] DEFAULT 1,
    CONSTRAINT [Proveedor_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Compra] (
    [id] INT NOT NULL IDENTITY(1,1),
    [fecha] DATETIME2 NOT NULL CONSTRAINT [Compra_fecha_df] DEFAULT CURRENT_TIMESTAMP,
    [hora] NVARCHAR(10) NOT NULL CONSTRAINT [Compra_hora_df] DEFAULT '',
    [total] DECIMAL(18,2) NOT NULL CONSTRAINT [Compra_total_df] DEFAULT 0,
    [estado] NVARCHAR(20) NOT NULL CONSTRAINT [Compra_estado_df] DEFAULT 'CONFIRMADA',
    [formaPago] NVARCHAR(20) NOT NULL CONSTRAINT [Compra_formaPago_df] DEFAULT 'EFECTIVO',
    [observaciones] NVARCHAR(500) NOT NULL CONSTRAINT [Compra_observaciones_df] DEFAULT '',
    [idProveedor] INT NOT NULL,
    [idUsuario] INT NOT NULL,
    CONSTRAINT [Compra_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[DetalleCompra] (
    [id] INT NOT NULL IDENTITY(1,1),
    [cantidad] INT NOT NULL,
    [precioCompra] DECIMAL(18,2) NOT NULL,
    [subtotal] DECIMAL(18,2) NOT NULL,
    [idCompra] INT NOT NULL,
    [idProducto] INT NOT NULL,
    CONSTRAINT [DetalleCompra_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Cliente] (
    [id] INT NOT NULL IDENTITY(1,1),
    [nombre] NVARCHAR(150) NOT NULL,
    [nit] NVARCHAR(30) NOT NULL CONSTRAINT [Cliente_nit_df] DEFAULT '',
    [telefono] NVARCHAR(50) NOT NULL CONSTRAINT [Cliente_telefono_df] DEFAULT '',
    [direccion] NVARCHAR(300) NOT NULL CONSTRAINT [Cliente_direccion_df] DEFAULT '',
    [activo] BIT NOT NULL CONSTRAINT [Cliente_activo_df] DEFAULT 1,
    [idUsuario] INT,
    CONSTRAINT [Cliente_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Venta] (
    [id] INT NOT NULL IDENTITY(1,1),
    [fecha] DATETIME2 NOT NULL CONSTRAINT [Venta_fecha_df] DEFAULT CURRENT_TIMESTAMP,
    [hora] NVARCHAR(10) NOT NULL CONSTRAINT [Venta_hora_df] DEFAULT '',
    [total] DECIMAL(18,2) NOT NULL CONSTRAINT [Venta_total_df] DEFAULT 0,
    [estado] NVARCHAR(20) NOT NULL CONSTRAINT [Venta_estado_df] DEFAULT 'CONFIRMADA',
    [metodoPago] NVARCHAR(20) NOT NULL CONSTRAINT [Venta_metodoPago_df] DEFAULT 'EFECTIVO',
    [idUsuario] INT NOT NULL,
    [idCliente] INT,
    [idCierreCaja] INT,
    [motivoAnulacion] NVARCHAR(500) NOT NULL CONSTRAINT [Venta_motivoAnulacion_df] DEFAULT '',
    CONSTRAINT [Venta_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[DetalleVenta] (
    [id] INT NOT NULL IDENTITY(1,1),
    [cantidad] INT NOT NULL,
    [precioUnitario] DECIMAL(18,2) NOT NULL,
    [subtotal] DECIMAL(18,2) NOT NULL,
    [costoUnitario] DECIMAL(18,2) NOT NULL CONSTRAINT [DetalleVenta_costoUnitario_df] DEFAULT 0,
    [idVenta] INT NOT NULL,
    [idProducto] INT NOT NULL,
    CONSTRAINT [DetalleVenta_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Boleto] (
    [id] INT NOT NULL IDENTITY(1,1),
    [numeroComprobante] NVARCHAR(30) NOT NULL,
    [fechaEmision] DATETIME2 NOT NULL CONSTRAINT [Boleto_fechaEmision_df] DEFAULT CURRENT_TIMESTAMP,
    [horaEmision] NVARCHAR(10) NOT NULL CONSTRAINT [Boleto_horaEmision_df] DEFAULT '',
    [estado] NVARCHAR(20) NOT NULL CONSTRAINT [Boleto_estado_df] DEFAULT 'EMITIDO',
    [idVenta] INT NOT NULL,
    CONSTRAINT [Boleto_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Boleto_numeroComprobante_key] UNIQUE NONCLUSTERED ([numeroComprobante]),
    CONSTRAINT [Boleto_idVenta_key] UNIQUE NONCLUSTERED ([idVenta])
);

-- CreateTable
CREATE TABLE [dbo].[Vehiculo] (
    [id] INT NOT NULL IDENTITY(1,1),
    [placa] NVARCHAR(20) NOT NULL,
    [marca] NVARCHAR(80) NOT NULL CONSTRAINT [Vehiculo_marca_df] DEFAULT '',
    [modelo] NVARCHAR(80) NOT NULL CONSTRAINT [Vehiculo_modelo_df] DEFAULT '',
    [anio] INT NOT NULL CONSTRAINT [Vehiculo_anio_df] DEFAULT 2020,
    [tipoMotor] NVARCHAR(50) NOT NULL CONSTRAINT [Vehiculo_tipoMotor_df] DEFAULT '',
    [kilometrajeActual] INT NOT NULL CONSTRAINT [Vehiculo_kilometrajeActual_df] DEFAULT 0,
    [idCliente] INT NOT NULL,
    CONSTRAINT [Vehiculo_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Vehiculo_placa_key] UNIQUE NONCLUSTERED ([placa])
);

-- CreateTable
CREATE TABLE [dbo].[AplicacionProducto] (
    [id] INT NOT NULL IDENTITY(1,1),
    [fecha] DATETIME2 NOT NULL CONSTRAINT [AplicacionProducto_fecha_df] DEFAULT CURRENT_TIMESTAMP,
    [kilometraje] INT NOT NULL CONSTRAINT [AplicacionProducto_kilometraje_df] DEFAULT 0,
    [cantidadUtilizada] DECIMAL(18,2) NOT NULL CONSTRAINT [AplicacionProducto_cantidadUtilizada_df] DEFAULT 1,
    [observaciones] NVARCHAR(500) NOT NULL CONSTRAINT [AplicacionProducto_observaciones_df] DEFAULT '',
    [idVehiculo] INT NOT NULL,
    [idDetalleVenta] INT NOT NULL,
    CONSTRAINT [AplicacionProducto_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[PlanCuenta] (
    [id] INT NOT NULL IDENTITY(1,1),
    [codigoCuenta] NVARCHAR(30) NOT NULL,
    [nombreCuenta] NVARCHAR(150) NOT NULL,
    [tipoCuenta] NVARCHAR(20) NOT NULL,
    [naturaleza] NVARCHAR(20) NOT NULL,
    [nivel] INT NOT NULL CONSTRAINT [PlanCuenta_nivel_df] DEFAULT 1,
    [idCuentaPadre] INT,
    [aceptaMovimiento] BIT NOT NULL CONSTRAINT [PlanCuenta_aceptaMovimiento_df] DEFAULT 0,
    CONSTRAINT [PlanCuenta_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [PlanCuenta_codigoCuenta_key] UNIQUE NONCLUSTERED ([codigoCuenta])
);

-- CreateTable
CREATE TABLE [dbo].[PeriodoContable] (
    [id] INT NOT NULL IDENTITY(1,1),
    [anio] INT NOT NULL,
    [mes] INT NOT NULL,
    [nombrePeriodo] NVARCHAR(80) NOT NULL,
    [estado] NVARCHAR(20) NOT NULL CONSTRAINT [PeriodoContable_estado_df] DEFAULT 'ABIERTO',
    [fechaInicio] DATETIME2 NOT NULL,
    [fechaFin] DATETIME2 NOT NULL,
    [cerradoEn] DATETIME2,
    CONSTRAINT [PeriodoContable_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [PeriodoContable_anio_mes_key] UNIQUE NONCLUSTERED ([anio],[mes])
);

-- CreateTable
CREATE TABLE [dbo].[AsientoContable] (
    [id] INT NOT NULL IDENTITY(1,1),
    [numeroAsiento] INT NOT NULL,
    [fechaAsiento] DATETIME2 NOT NULL,
    [idPeriodo] INT NOT NULL,
    [idVenta] INT,
    [idCompra] INT,
    [tipoAsiento] NVARCHAR(30) NOT NULL CONSTRAINT [AsientoContable_tipoAsiento_df] DEFAULT 'MANUAL',
    [glosaGeneral] NVARCHAR(500) NOT NULL,
    [estado] NVARCHAR(20) NOT NULL CONSTRAINT [AsientoContable_estado_df] DEFAULT 'BORRADOR',
    [idUsuario] INT NOT NULL,
    [idAsientoOrigen] INT,
    [motivoAnulacion] NVARCHAR(500) NOT NULL CONSTRAINT [AsientoContable_motivoAnulacion_df] DEFAULT '',
    [creadoEn] DATETIME2 NOT NULL CONSTRAINT [AsientoContable_creadoEn_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [AsientoContable_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [AsientoContable_idPeriodo_numeroAsiento_key] UNIQUE NONCLUSTERED ([idPeriodo],[numeroAsiento])
);

-- CreateTable
CREATE TABLE [dbo].[DetalleAsiento] (
    [id] INT NOT NULL IDENTITY(1,1),
    [idAsiento] INT NOT NULL,
    [idCuenta] INT NOT NULL,
    [glosaLinea] NVARCHAR(300) NOT NULL CONSTRAINT [DetalleAsiento_glosaLinea_df] DEFAULT '',
    [debe] DECIMAL(18,2) NOT NULL CONSTRAINT [DetalleAsiento_debe_df] DEFAULT 0,
    [haber] DECIMAL(18,2) NOT NULL CONSTRAINT [DetalleAsiento_haber_df] DEFAULT 0,
    CONSTRAINT [DetalleAsiento_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Informe] (
    [id] INT NOT NULL IDENTITY(1,1),
    [tipoInforme] NVARCHAR(60) NOT NULL,
    [fechaGeneracion] DATETIME2 NOT NULL CONSTRAINT [Informe_fechaGeneracion_df] DEFAULT CURRENT_TIMESTAMP,
    [descripcion] NVARCHAR(500) NOT NULL CONSTRAINT [Informe_descripcion_df] DEFAULT '',
    [parametros] NVARCHAR(max) NOT NULL CONSTRAINT [Informe_parametros_df] DEFAULT '{}',
    [idUsuario] INT NOT NULL,
    CONSTRAINT [Informe_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Bitacora] (
    [id] INT NOT NULL IDENTITY(1,1),
    [fecha] DATETIME2 NOT NULL CONSTRAINT [Bitacora_fecha_df] DEFAULT CURRENT_TIMESTAMP,
    [idUsuario] INT,
    [accion] NVARCHAR(60) NOT NULL,
    [modulo] NVARCHAR(60) NOT NULL,
    [descripcion] NVARCHAR(500) NOT NULL CONSTRAINT [Bitacora_descripcion_df] DEFAULT '',
    [entidad] NVARCHAR(60) NOT NULL CONSTRAINT [Bitacora_entidad_df] DEFAULT '',
    [idEntidad] INT,
    CONSTRAINT [Bitacora_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[CierreCaja] (
    [id] INT NOT NULL IDENTITY(1,1),
    [fecha] DATETIME2 NOT NULL,
    [estado] NVARCHAR(20) NOT NULL CONSTRAINT [CierreCaja_estado_df] DEFAULT 'ABIERTO',
    [totalEfectivo] DECIMAL(18,2) NOT NULL CONSTRAINT [CierreCaja_totalEfectivo_df] DEFAULT 0,
    [totalQR] DECIMAL(18,2) NOT NULL CONSTRAINT [CierreCaja_totalQR_df] DEFAULT 0,
    [totalTransferencia] DECIMAL(18,2) NOT NULL CONSTRAINT [CierreCaja_totalTransferencia_df] DEFAULT 0,
    [totalGeneral] DECIMAL(18,2) NOT NULL CONSTRAINT [CierreCaja_totalGeneral_df] DEFAULT 0,
    [fechaApertura] DATETIME2 NOT NULL CONSTRAINT [CierreCaja_fechaApertura_df] DEFAULT CURRENT_TIMESTAMP,
    [fechaCierre] DATETIME2,
    [idUsuarioApertura] INT NOT NULL,
    [idUsuarioCierre] INT,
    [observaciones] NVARCHAR(500) NOT NULL CONSTRAINT [CierreCaja_observaciones_df] DEFAULT '',
    CONSTRAINT [CierreCaja_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Configuracion] (
    [id] INT NOT NULL CONSTRAINT [Configuracion_id_df] DEFAULT 1,
    [nombreEmpresa] NVARCHAR(150) NOT NULL CONSTRAINT [Configuracion_nombreEmpresa_df] DEFAULT 'Tienda de Lubricantes LINO',
    [direccion] NVARCHAR(300) NOT NULL CONSTRAINT [Configuracion_direccion_df] DEFAULT 'Av. Principal #123, Santa Cruz de la Sierra',
    [telefono] NVARCHAR(50) NOT NULL CONSTRAINT [Configuracion_telefono_df] DEFAULT '+591 700-00000',
    [nit] NVARCHAR(30) NOT NULL CONSTRAINT [Configuracion_nit_df] DEFAULT '0000000000',
    [ciudad] NVARCHAR(150) NOT NULL CONSTRAINT [Configuracion_ciudad_df] DEFAULT 'Santa Cruz de la Sierra, Bolivia',
    [moneda] NVARCHAR(50) NOT NULL CONSTRAINT [Configuracion_moneda_df] DEFAULT 'Bolivianos',
    [simboloMoneda] NVARCHAR(10) NOT NULL CONSTRAINT [Configuracion_simboloMoneda_df] DEFAULT 'Bs',
    [diasAlertaVencimiento] INT NOT NULL CONSTRAINT [Configuracion_diasAlertaVencimiento_df] DEFAULT 30,
    [metodoValoracion] NVARCHAR(50) NOT NULL CONSTRAINT [Configuracion_metodoValoracion_df] DEFAULT 'COSTO_PROMEDIO_PONDERADO',
    [mensajeComprobante] NVARCHAR(300) NOT NULL CONSTRAINT [Configuracion_mensajeComprobante_df] DEFAULT 'Comprobante interno de venta - no constituye factura fiscal',
    CONSTRAINT [Configuracion_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Producto_idCategoria_idx] ON [dbo].[Producto]([idCategoria]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Producto_nombre_idx] ON [dbo].[Producto]([nombre]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [MovimientoStock_idProducto_idx] ON [dbo].[MovimientoStock]([idProducto]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [MovimientoStock_fecha_idx] ON [dbo].[MovimientoStock]([fecha]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [AlertaStock_estado_idx] ON [dbo].[AlertaStock]([estado]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Compra_fecha_idx] ON [dbo].[Compra]([fecha]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [DetalleCompra_idCompra_idx] ON [dbo].[DetalleCompra]([idCompra]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Venta_fecha_idx] ON [dbo].[Venta]([fecha]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [DetalleVenta_idVenta_idx] ON [dbo].[DetalleVenta]([idVenta]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [PlanCuenta_idCuentaPadre_idx] ON [dbo].[PlanCuenta]([idCuentaPadre]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [AsientoContable_idVenta_tipoAsiento_idx] ON [dbo].[AsientoContable]([idVenta], [tipoAsiento]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [AsientoContable_idCompra_tipoAsiento_idx] ON [dbo].[AsientoContable]([idCompra], [tipoAsiento]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [AsientoContable_fechaAsiento_idx] ON [dbo].[AsientoContable]([fechaAsiento]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [DetalleAsiento_idCuenta_idx] ON [dbo].[DetalleAsiento]([idCuenta]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [DetalleAsiento_idAsiento_idx] ON [dbo].[DetalleAsiento]([idAsiento]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Bitacora_fecha_idx] ON [dbo].[Bitacora]([fecha]);

-- AddForeignKey
ALTER TABLE [dbo].[Producto] ADD CONSTRAINT [Producto_idCategoria_fkey] FOREIGN KEY ([idCategoria]) REFERENCES [dbo].[Categoria]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[MovimientoStock] ADD CONSTRAINT [MovimientoStock_idProducto_fkey] FOREIGN KEY ([idProducto]) REFERENCES [dbo].[Producto]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[MovimientoStock] ADD CONSTRAINT [MovimientoStock_idUsuario_fkey] FOREIGN KEY ([idUsuario]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[MovimientoStock] ADD CONSTRAINT [MovimientoStock_idCompra_fkey] FOREIGN KEY ([idCompra]) REFERENCES [dbo].[Compra]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[MovimientoStock] ADD CONSTRAINT [MovimientoStock_idVenta_fkey] FOREIGN KEY ([idVenta]) REFERENCES [dbo].[Venta]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AlertaStock] ADD CONSTRAINT [AlertaStock_idProducto_fkey] FOREIGN KEY ([idProducto]) REFERENCES [dbo].[Producto]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[HistorialPrecio] ADD CONSTRAINT [HistorialPrecio_idProducto_fkey] FOREIGN KEY ([idProducto]) REFERENCES [dbo].[Producto]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[HistorialPrecio] ADD CONSTRAINT [HistorialPrecio_idUsuario_fkey] FOREIGN KEY ([idUsuario]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Compra] ADD CONSTRAINT [Compra_idProveedor_fkey] FOREIGN KEY ([idProveedor]) REFERENCES [dbo].[Proveedor]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Compra] ADD CONSTRAINT [Compra_idUsuario_fkey] FOREIGN KEY ([idUsuario]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetalleCompra] ADD CONSTRAINT [DetalleCompra_idCompra_fkey] FOREIGN KEY ([idCompra]) REFERENCES [dbo].[Compra]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetalleCompra] ADD CONSTRAINT [DetalleCompra_idProducto_fkey] FOREIGN KEY ([idProducto]) REFERENCES [dbo].[Producto]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Cliente] ADD CONSTRAINT [Cliente_idUsuario_fkey] FOREIGN KEY ([idUsuario]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Venta] ADD CONSTRAINT [Venta_idUsuario_fkey] FOREIGN KEY ([idUsuario]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Venta] ADD CONSTRAINT [Venta_idCliente_fkey] FOREIGN KEY ([idCliente]) REFERENCES [dbo].[Cliente]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Venta] ADD CONSTRAINT [Venta_idCierreCaja_fkey] FOREIGN KEY ([idCierreCaja]) REFERENCES [dbo].[CierreCaja]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetalleVenta] ADD CONSTRAINT [DetalleVenta_idVenta_fkey] FOREIGN KEY ([idVenta]) REFERENCES [dbo].[Venta]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetalleVenta] ADD CONSTRAINT [DetalleVenta_idProducto_fkey] FOREIGN KEY ([idProducto]) REFERENCES [dbo].[Producto]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Boleto] ADD CONSTRAINT [Boleto_idVenta_fkey] FOREIGN KEY ([idVenta]) REFERENCES [dbo].[Venta]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Vehiculo] ADD CONSTRAINT [Vehiculo_idCliente_fkey] FOREIGN KEY ([idCliente]) REFERENCES [dbo].[Cliente]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AplicacionProducto] ADD CONSTRAINT [AplicacionProducto_idVehiculo_fkey] FOREIGN KEY ([idVehiculo]) REFERENCES [dbo].[Vehiculo]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AplicacionProducto] ADD CONSTRAINT [AplicacionProducto_idDetalleVenta_fkey] FOREIGN KEY ([idDetalleVenta]) REFERENCES [dbo].[DetalleVenta]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[PlanCuenta] ADD CONSTRAINT [PlanCuenta_idCuentaPadre_fkey] FOREIGN KEY ([idCuentaPadre]) REFERENCES [dbo].[PlanCuenta]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AsientoContable] ADD CONSTRAINT [AsientoContable_idPeriodo_fkey] FOREIGN KEY ([idPeriodo]) REFERENCES [dbo].[PeriodoContable]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AsientoContable] ADD CONSTRAINT [AsientoContable_idVenta_fkey] FOREIGN KEY ([idVenta]) REFERENCES [dbo].[Venta]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AsientoContable] ADD CONSTRAINT [AsientoContable_idCompra_fkey] FOREIGN KEY ([idCompra]) REFERENCES [dbo].[Compra]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AsientoContable] ADD CONSTRAINT [AsientoContable_idUsuario_fkey] FOREIGN KEY ([idUsuario]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[AsientoContable] ADD CONSTRAINT [AsientoContable_idAsientoOrigen_fkey] FOREIGN KEY ([idAsientoOrigen]) REFERENCES [dbo].[AsientoContable]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetalleAsiento] ADD CONSTRAINT [DetalleAsiento_idAsiento_fkey] FOREIGN KEY ([idAsiento]) REFERENCES [dbo].[AsientoContable]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[DetalleAsiento] ADD CONSTRAINT [DetalleAsiento_idCuenta_fkey] FOREIGN KEY ([idCuenta]) REFERENCES [dbo].[PlanCuenta]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Informe] ADD CONSTRAINT [Informe_idUsuario_fkey] FOREIGN KEY ([idUsuario]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Bitacora] ADD CONSTRAINT [Bitacora_idUsuario_fkey] FOREIGN KEY ([idUsuario]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[CierreCaja] ADD CONSTRAINT [CierreCaja_idUsuarioApertura_fkey] FOREIGN KEY ([idUsuarioApertura]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[CierreCaja] ADD CONSTRAINT [CierreCaja_idUsuarioCierre_fkey] FOREIGN KEY ([idUsuarioCierre]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH

