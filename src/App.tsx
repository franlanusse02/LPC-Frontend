import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./lib/auth-provider";
import RootLayout from "./layouts/RootLayout";
import Login from "@/modules/identity/pages/Login";

import AdminDashboard from "@/modules/analytics/pages/AdminDashboard";
import EncargadoDashboard from "@/modules/analytics/pages/EncargadoDashboard";
import ContabilidadDashboard from "@/modules/analytics/pages/ContabilidadDashboard";

import CierresEncargado from "@/modules/cierres/pages/CierresEncargado";
import CierresContabilidad from "@/modules/cierres/pages/CierresContabilidad";
import NuevoCierrePage from "@/modules/cierres/pages/NuevoCierrePage";
import EditarCierrePage from "@/modules/cierres/pages/EditarCierrePage";

import { AdminRoute } from "@/modules/identity/components/AdminRoute";
import { ProtectedRoute } from "@/modules/identity/components/ProtectedRoute";
import { AuthListener } from "@/modules/identity/components/AuthListener";

import ComedoresPage from "./modules/catalogo/pages/comedores";
import PuntosDeVentaPage from "./modules/catalogo/pages/puntos-de-venta";
import UsuariosPage from "./modules/catalogo/pages/usuarios";
import LegajosPage from "./modules/rrhh/pages/legajos";
import RrhhDashboard from "./modules/rrhh/pages/RrhhDashboard";
import LegajoDetallePage from "./modules/rrhh/pages/legajo-detalle";
import ParametrosPage from "./modules/rrhh/pages/parametros";
import SemanasPage from "./modules/rrhh/pages/semanas";
import ProductosPage from "./modules/catalogo/pages/productos";
import ConsumidoresPage from "./modules/catalogo/pages/consumidores";
import ProveedoresPage from "./modules/catalogo/pages/proveedores";
import BancosPage from "./modules/catalogo/pages/bancos";
import EmpleadosPage from "./modules/catalogo/pages/empleados";
import CentrosCostoPage from "./modules/catalogo/pages/centros-costo";
import PartidasPage from "./modules/catalogo/pages/partidas";
import RazonesSocialesPage from "./modules/catalogo/pages/razones-sociales";
import SociedadesPage from "./modules/catalogo/pages/sociedades";
import ComprasEncargado from "./modules/compras/pages/ComprasEncargado";
import NuevaFacturaPage from "./modules/compras/pages/nueva-factura";
import ComprasContabilidad from "./modules/compras/pages/ComprasContabilidad";
import EditarFacturaPage from "./modules/compras/pages/EditarFacturaPage";
import NuevaOrdenPage from "./modules/compras/pages/nueva-orden";
import EditarOrdenPage from "./modules/compras/pages/EditarOrdenPage";
import ProveedorItemsPage from "./modules/catalogo/pages/proveedor-items";
import ConsumosEncargado from "./modules/consumos/pages/ConsumosEncargado";
import NuevoConsumoPage from "./modules/consumos/pages/nuevo-consumo";
import ConsumosContabilidad from "./modules/consumos/pages/ConsumosContabilidad";
import EditarConsumoPage from "./modules/consumos/pages/EditarConsumoPage";
import EventosEncargado from "./modules/eventos/pages/EventosEncargado";
import NuevoEventoPage from "./modules/eventos/pages/nuevo-evento";
import EventosContabilidad from "./modules/eventos/pages/EventosContabilidad";
import EditarEventoPage from "./modules/eventos/pages/EditarEventoPage";
import ImportarPage from "./modules/imports/pages/ImportarPage";
import ImportJobPage from "./modules/imports/pages/ImportJobPage";
import CajasChicasPage from "./modules/caja-chica/pages/CajasChicasPage";
import ConceptosCajaChicaPage from "./modules/caja-chica/pages/ConceptosCajaChicaPage";
import CajaChicaDetallePage from "./modules/caja-chica/pages/CajaChicaDetallePage";
import CargarCajaChicaPage from "./modules/caja-chica/pages/CargarCajaChicaPage";

import CargaDatosDashboard from "@/modules/analytics/pages/CargaDatosDashboard";
import CierresCargaDatos from "./modules/cierres/pages/CierresCargaDatos";
import ComprasCargaDatos from "./modules/compras/pages/ComprasCargaDatos";
import ConsumosCargaDatos from "./modules/consumos/pages/ConsumosCargaDatos";
import EventosCargaDatos from "./modules/eventos/pages/EventosCargaDatos";

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AuthListener />

        <Routes>
          <Route path="/login" element={<Login />} />

          {/* Admin Only */}
          <Route element={<AdminRoute />}>
            <Route element={<RootLayout />}>
              <Route path="/" element={<AdminDashboard />} />
              <Route path="/usuarios" element={<UsuariosPage />} />
              <Route path="/legajos" element={<LegajosPage />} />
              <Route path="/sociedades" element={<SociedadesPage />} />
              <Route path="/caja-chica/conceptos" element={<ConceptosCajaChicaPage />} />
            </Route>
          </Route>

          {/* Encargado */}
          <Route element={<ProtectedRoute allowOnly="ENCARGADO" />}>
            <Route element={<RootLayout />}>
              <Route path="/encargado" element={<EncargadoDashboard />} />
              <Route
                path="/encargado/cierres"
                element={<CierresEncargado />}
              />
              <Route
                path="/encargado/cierres/nuevo"
                element={<NuevoCierrePage />}
              />
              <Route
                path="/encargado/compras"
                element={<ComprasEncargado />}
              />
              <Route
                path="/encargado/compras/facturas/nueva"
                element={<NuevaFacturaPage />}
              />
              <Route
                path="/encargado/compras/ordenes/nueva"
                element={<NuevaOrdenPage />}
              />
              <Route
                path="/encargado/consumos"
                element={<ConsumosEncargado />}
              />
              <Route
                path="/encargado/consumos/nuevo"
                element={<NuevoConsumoPage />}
              />
              <Route
                path="/encargado/eventos"
                element={<EventosEncargado />}
              />
              <Route
                path="/encargado/eventos/nuevo"
                element={<NuevoEventoPage />}
              />
              <Route
                path="/encargado/cierres/:id/editar"
                element={<EditarCierrePage basePath="/encargado" />}
              />
              <Route
                path="/encargado/compras/:id/editar"
                element={<EditarFacturaPage basePath="/encargado" />}
              />
              <Route
                path="/encargado/compras/ordenes/:id/editar"
                element={<EditarOrdenPage basePath="/encargado" />}
              />
              <Route
                path="/encargado/eventos/:id/editar"
                element={<EditarEventoPage basePath="/encargado" />}
              />
              <Route
                path="/encargado/consumos/:id/editar"
                element={<EditarConsumoPage basePath="/encargado" />}
              />
            </Route>
          </Route>

          {/* Carga Datos */}
          <Route element={<ProtectedRoute allowOnly="CARGA_DATOS" />}>
            <Route element={<RootLayout />}>
              <Route path="/carga-datos" element={<CargaDatosDashboard />} />
              <Route path="/carga-datos/cierres" element={<CierresCargaDatos />} />
              <Route path="/carga-datos/cierres/nuevo" element={<NuevoCierrePage basePath="/carga-datos" />} />
              <Route path="/carga-datos/compras" element={<ComprasCargaDatos />} />
              <Route path="/carga-datos/compras/facturas/nueva" element={<NuevaFacturaPage basePath="/carga-datos" />} />
              <Route path="/carga-datos/compras/ordenes/nueva" element={<NuevaOrdenPage basePath="/carga-datos" />} />
              <Route path="/carga-datos/consumos" element={<ConsumosCargaDatos />} />
              <Route path="/carga-datos/consumos/nuevo" element={<NuevoConsumoPage basePath="/carga-datos" />} />
              <Route path="/carga-datos/eventos" element={<EventosCargaDatos />} />
              <Route path="/carga-datos/eventos/nuevo" element={<NuevoEventoPage basePath="/carga-datos" />} />
            </Route>
          </Route>

          {/* Contabilidad */}
          {/* RRHH */}
          <Route element={<ProtectedRoute allowOnly="RRHH" />}>
            <Route element={<RootLayout />}>
              <Route path="/rrhh" element={<RrhhDashboard />} />
              <Route path="/rrhh/legajos" element={<LegajosPage />} />
              <Route path="/rrhh/legajos/:id" element={<LegajoDetallePage />} />
              <Route path="/rrhh/parametros" element={<ParametrosPage />} />
              <Route path="/rrhh/semanas" element={<SemanasPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute allowOnly="CONTABILIDAD" />}>
            <Route element={<RootLayout />}>
              <Route
                path="/contabilidad"
                element={<ContabilidadDashboard />}
              />
              <Route
                path="/contabilidad/cierres"
                element={<CierresContabilidad />}
              />
              <Route
                path="/contabilidad/cierres/:id"
                element={<EditarCierrePage />}
              />
              <Route
                path="/contabilidad/compras"
                element={<ComprasContabilidad />}
              />
              <Route
                path="/contabilidad/compras/:id/editar"
                element={<EditarFacturaPage />}
              />
              <Route
                path="/contabilidad/compras/ordenes/:id/editar"
                element={<EditarOrdenPage />}
              />
              <Route
                path="/contabilidad/consumos"
                element={<ConsumosContabilidad />}
              />
              <Route
                path="/contabilidad/consumos/:id/editar"
                element={<EditarConsumoPage basePath="/contabilidad" />}
              />
              <Route
                path="/contabilidad/eventos"
                element={<EventosContabilidad />}
              />
              <Route
                path="/contabilidad/eventos/:id/editar"
                element={<EditarEventoPage />}
              />
              <Route path="/contabilidad/compras/facturas/nueva" element={<NuevaFacturaPage basePath="/contabilidad" />} />
              <Route path="/contabilidad/compras/ordenes/nueva" element={<NuevaOrdenPage basePath="/contabilidad" />} />
              <Route path="/contabilidad/cierres/nuevo" element={<NuevoCierrePage basePath="/contabilidad" />} />
              <Route path="/contabilidad/consumos/nuevo" element={<NuevoConsumoPage basePath="/contabilidad" />} />
              <Route path="/contabilidad/eventos/nuevo" element={<NuevoEventoPage basePath="/contabilidad" />} />
              <Route
                path="/contabilidad/importar"
                element={<ImportarPage />}
              />
              <Route
                path="/contabilidad/importar/:type/:jobId"
                element={<ImportJobPage />}
              />

            </Route>
          </Route>

          {/* Catalogo — any authenticated user */}
          <Route element={<ProtectedRoute />}>
            <Route element={<RootLayout />}>
              {/* Caja chica: per-caja access is enforced by the backend */}
              <Route path="/caja-chica" element={<CajasChicasPage />} />
              <Route path="/caja-chica/cargar" element={<CargarCajaChicaPage />} />
              <Route path="/caja-chica/:id" element={<CajaChicaDetallePage />} />
              <Route path="/catalogo/comedores" element={<ComedoresPage />} />
              <Route
                path="/catalogo/puntos-de-venta"
                element={<PuntosDeVentaPage />}
              />
              <Route path="/catalogo/productos" element={<ProductosPage />} />
              <Route
                path="/catalogo/consumidores"
                element={<ConsumidoresPage />}
              />
              <Route
                path="/catalogo/proveedores"
                element={<ProveedoresPage />}
              />
              <Route path="/catalogo/bancos" element={<BancosPage />} />
              <Route
                path="/catalogo/empleados"
                element={<EmpleadosPage />}
              />
              <Route
                path="/catalogo/razones-sociales"
                element={<RazonesSocialesPage />}
              />
              <Route
                path="/catalogo/centros-costo"
                element={<CentrosCostoPage />}
              />
              <Route
                path="/catalogo/partidas"
                element={<PartidasPage />}
              />
              <Route
                path="/catalogo/proveedor-items"
                element={<ProveedorItemsPage />}
              />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
