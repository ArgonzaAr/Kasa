
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "articulo_lista": {
                  Row: {
                    "agregado_por": string | null,"cantidad": number | null,"creado_en": string,"gasto_id": string | null,"hecho": boolean,"hecho_por": string | null,"id": string,"lista_id": string,"orden": number,"precio_centavos": number | null,"texto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agregado_por"?: string | null,"cantidad"?: number | null,"creado_en"?: string,"gasto_id"?: string | null,"hecho"?: boolean,"hecho_por"?: string | null,"id"?: string,"lista_id": string,"orden"?: number,"precio_centavos"?: number | null,"texto": string
                  }
                  Update: {
                    "agregado_por"?: string | null,"cantidad"?: number | null,"creado_en"?: string,"gasto_id"?: string | null,"hecho"?: boolean,"hecho_por"?: string | null,"id"?: string,"lista_id"?: string,"orden"?: number,"precio_centavos"?: number | null,"texto"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "articulo_lista_agregado_por_fkey"
      columns: ["agregado_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "articulo_lista_gasto_id_fkey"
      columns: ["gasto_id"]
isOneToOne: false
      referencedRelation: "gasto"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "articulo_lista_hecho_por_fkey"
      columns: ["hecho_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "articulo_lista_lista_id_fkey"
      columns: ["lista_id"]
isOneToOne: false
      referencedRelation: "lista"
      referencedColumns: ["id"]
    }
                  ]
                },"asignacion": {
                  Row: {
                    "concepto": string | null,"creado_en": string,"creado_por": string | null,"familia_id": string,"fecha": string,"id": string,"menor_id": string,"moneda": string,"monto_centavos": number
                  }
                  ComputedFields: never
                  Insert: {
                    "concepto"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"familia_id": string,"fecha"?: string,"id"?: string,"menor_id": string,"moneda"?: string,"monto_centavos": number
                  }
                  Update: {
                    "concepto"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"familia_id"?: string,"fecha"?: string,"id"?: string,"menor_id"?: string,"moneda"?: string,"monto_centavos"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "asignacion_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asignacion_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asignacion_menor_id_fkey"
      columns: ["menor_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"aviso": {
                  Row: {
                    "actualizado_en": string,"agrupa": string | null,"creado_en": string,"cuerpo": string | null,"datos": Json | null,"enviado_en": string | null,"id": string,"leido": boolean,"tipo": string,"titulo": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"agrupa"?: string | null,"creado_en"?: string,"cuerpo"?: string | null,"datos"?: Json | null,"enviado_en"?: string | null,"id"?: string,"leido"?: boolean,"tipo": string,"titulo": string,"usuario_id": string
                  }
                  Update: {
                    "actualizado_en"?: string,"agrupa"?: string | null,"creado_en"?: string,"cuerpo"?: string | null,"datos"?: Json | null,"enviado_en"?: string | null,"id"?: string,"leido"?: boolean,"tipo"?: string,"titulo"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "aviso_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"bitacora": {
                  Row: {
                    "accion": string,"actor_id": string | null,"antes": Json | null,"en": string,"familia_id": string,"id": number,"registro_id": string | null,"tabla": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accion": string,"actor_id"?: string | null,"antes"?: Json | null,"en"?: string,"familia_id": string,"id"?: never,"registro_id"?: string | null,"tabla": string
                  }
                  Update: {
                    "accion"?: string,"actor_id"?: string | null,"antes"?: Json | null,"en"?: string,"familia_id"?: string,"id"?: never,"registro_id"?: string | null,"tabla"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bitacora_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bitacora_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    }
                  ]
                },"categoria": {
                  Row: {
                    "familia_id": string,"icono": string | null,"id": string,"nombre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "familia_id": string,"icono"?: string | null,"id"?: string,"nombre": string
                  }
                  Update: {
                    "familia_id"?: string,"icono"?: string | null,"id"?: string,"nombre"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categoria_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    }
                  ]
                },"cuenta_compartida": {
                  Row: {
                    "banco": string | null,"creado_en": string,"familia_id": string,"id": string,"meta_centavos": number | null,"moneda": string,"nombre": string,"saldo_inicial_centavos": number,"ultimos4": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "banco"?: string | null,"creado_en"?: string,"familia_id": string,"id"?: string,"meta_centavos"?: number | null,"moneda"?: string,"nombre": string,"saldo_inicial_centavos"?: number,"ultimos4"?: string | null
                  }
                  Update: {
                    "banco"?: string | null,"creado_en"?: string,"familia_id"?: string,"id"?: string,"meta_centavos"?: number | null,"moneda"?: string,"nombre"?: string,"saldo_inicial_centavos"?: number,"ultimos4"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cuenta_compartida_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    }
                  ]
                },"cuenta_por_pagar": {
                  Row: {
                    "avisado_para": string | null,"aviso_dias": number | null,"creado_en": string,"creado_por": string | null,"dia_original": number | null,"estado": Database["public"]['Enums']["estado_cxp"],"familia_id": string,"fecha_limite": string,"gasto_id": string | null,"id": string,"moneda": string,"monto_centavos": number,"nombre": string,"pagada_en": string | null,"pagada_por": string | null,"regla_repeticion": string | null,"siguiente_id": string | null,"vencida_avisada": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "avisado_para"?: string | null,"aviso_dias"?: number | null,"creado_en"?: string,"creado_por"?: string | null,"dia_original"?: number | null,"estado"?: Database["public"]['Enums']["estado_cxp"],"familia_id": string,"fecha_limite": string,"gasto_id"?: string | null,"id"?: string,"moneda"?: string,"monto_centavos": number,"nombre": string,"pagada_en"?: string | null,"pagada_por"?: string | null,"regla_repeticion"?: string | null,"siguiente_id"?: string | null,"vencida_avisada"?: boolean
                  }
                  Update: {
                    "avisado_para"?: string | null,"aviso_dias"?: number | null,"creado_en"?: string,"creado_por"?: string | null,"dia_original"?: number | null,"estado"?: Database["public"]['Enums']["estado_cxp"],"familia_id"?: string,"fecha_limite"?: string,"gasto_id"?: string | null,"id"?: string,"moneda"?: string,"monto_centavos"?: number,"nombre"?: string,"pagada_en"?: string | null,"pagada_por"?: string | null,"regla_repeticion"?: string | null,"siguiente_id"?: string | null,"vencida_avisada"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "cuenta_por_pagar_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cuenta_por_pagar_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cuenta_por_pagar_gasto_id_fkey"
      columns: ["gasto_id"]
isOneToOne: true
      referencedRelation: "gasto"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cuenta_por_pagar_pagada_por_fkey"
      columns: ["pagada_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cuenta_por_pagar_siguiente_id_fkey"
      columns: ["siguiente_id"]
isOneToOne: false
      referencedRelation: "cuenta_por_pagar"
      referencedColumns: ["id"]
    }
                  ]
                },"dispositivo_push": {
                  Row: {
                    "creado_en": string,"id": string,"plataforma": string,"token_expo": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"id"?: string,"plataforma": string,"token_expo": string,"usuario_id": string
                  }
                  Update: {
                    "creado_en"?: string,"id"?: string,"plataforma"?: string,"token_expo"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "dispositivo_push_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"division": {
                  Row: {
                    "gasto_id": string,"parte_centavos": number,"porcentaje": number | null,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "gasto_id": string,"parte_centavos": number,"porcentaje"?: number | null,"usuario_id": string
                  }
                  Update: {
                    "gasto_id"?: string,"parte_centavos"?: number,"porcentaje"?: number | null,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "division_gasto_id_fkey"
      columns: ["gasto_id"]
isOneToOne: false
      referencedRelation: "gasto"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "division_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"envio_push": {
                  Row: {
                    "aviso_id": string,"creado_en": string,"detalle": string | null,"dispositivo_id": string | null,"estado": string,"id": string,"ticket": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "aviso_id": string,"creado_en"?: string,"detalle"?: string | null,"dispositivo_id"?: string | null,"estado": string,"id"?: string,"ticket"?: string | null
                  }
                  Update: {
                    "aviso_id"?: string,"creado_en"?: string,"detalle"?: string | null,"dispositivo_id"?: string | null,"estado"?: string,"id"?: string,"ticket"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "envio_push_aviso_id_fkey"
      columns: ["aviso_id"]
isOneToOne: false
      referencedRelation: "aviso"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "envio_push_dispositivo_id_fkey"
      columns: ["dispositivo_id"]
isOneToOne: false
      referencedRelation: "dispositivo_push"
      referencedColumns: ["id"]
    }
                  ]
                },"evento": {
                  Row: {
                    "creado_en": string,"duenio_id": string,"familia_id": string | null,"fin": string | null,"id": string,"inicio": string,"regla_repeticion": string | null,"tipo": Database["public"]['Enums']["tipo_evento"],"titulo": string,"todo_el_dia": boolean,"visibilidad": Database["public"]['Enums']["visibilidad"]
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"duenio_id": string,"familia_id"?: string | null,"fin"?: string | null,"id"?: string,"inicio": string,"regla_repeticion"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_evento"],"titulo": string,"todo_el_dia"?: boolean,"visibilidad"?: Database["public"]['Enums']["visibilidad"]
                  }
                  Update: {
                    "creado_en"?: string,"duenio_id"?: string,"familia_id"?: string | null,"fin"?: string | null,"id"?: string,"inicio"?: string,"regla_repeticion"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_evento"],"titulo"?: string,"todo_el_dia"?: boolean,"visibilidad"?: Database["public"]['Enums']["visibilidad"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "evento_duenio_id_fkey"
      columns: ["duenio_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evento_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    }
                  ]
                },"evento_participante": {
                  Row: {
                    "evento_id": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "evento_id": string,"usuario_id": string
                  }
                  Update: {
                    "evento_id"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "evento_participante_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "evento"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evento_participante_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"familia": {
                  Row: {
                    "creado_en": string,"id": string,"moneda_base": string,"nombre": string,"zona_horaria": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"id"?: string,"moneda_base"?: string,"nombre": string,"zona_horaria"?: string
                  }
                  Update: {
                    "creado_en"?: string,"id"?: string,"moneda_base"?: string,"nombre"?: string,"zona_horaria"?: string
                  }
                  Relationships: [
                    
                  ]
                },"gasto": {
                  Row: {
                    "beneficiario_id": string | null,"categoria_id": string | null,"creado_en": string,"creado_por": string | null,"cuenta_compartida_id": string | null,"familia_id": string,"fecha": string,"id": string,"moneda": string,"monto_centavos": number,"nota": string | null,"pago_usuario_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "beneficiario_id"?: string | null,"categoria_id"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"cuenta_compartida_id"?: string | null,"familia_id": string,"fecha"?: string,"id"?: string,"moneda"?: string,"monto_centavos": number,"nota"?: string | null,"pago_usuario_id"?: string | null
                  }
                  Update: {
                    "beneficiario_id"?: string | null,"categoria_id"?: string | null,"creado_en"?: string,"creado_por"?: string | null,"cuenta_compartida_id"?: string | null,"familia_id"?: string,"fecha"?: string,"id"?: string,"moneda"?: string,"monto_centavos"?: number,"nota"?: string | null,"pago_usuario_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "gasto_beneficiario_id_fkey"
      columns: ["beneficiario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gasto_categoria_id_fkey"
      columns: ["categoria_id"]
isOneToOne: false
      referencedRelation: "categoria"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gasto_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gasto_cuenta_compartida_id_fkey"
      columns: ["cuenta_compartida_id"]
isOneToOne: false
      referencedRelation: "cuenta_compartida"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gasto_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gasto_pago_usuario_id_fkey"
      columns: ["pago_usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"integrante_historico": {
                  Row: {
                    "familia_id": string,"nombre": string,"rol": Database["public"]['Enums']["rol"],"salio_en": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "familia_id": string,"nombre": string,"rol": Database["public"]['Enums']["rol"],"salio_en"?: string,"usuario_id": string
                  }
                  Update: {
                    "familia_id"?: string,"nombre"?: string,"rol"?: Database["public"]['Enums']["rol"],"salio_en"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "integrante_historico_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    }
                  ]
                },"intento_invitacion": {
                  Row: {
                    "en": string,"exitoso": boolean,"id": number,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "en"?: string,"exitoso": boolean,"id"?: never,"usuario_id": string
                  }
                  Update: {
                    "en"?: string,"exitoso"?: boolean,"id"?: never,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "intento_invitacion_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"invitacion": {
                  Row: {
                    "aceptada_por": string | null,"codigo": string,"creada_en": string,"creada_por": string | null,"estado": Database["public"]['Enums']["estado_invitacion"],"familia_id": string,"id": string,"rol": Database["public"]['Enums']["rol"],"vence_en": string
                  }
                  ComputedFields: never
                  Insert: {
                    "aceptada_por"?: string | null,"codigo": string,"creada_en"?: string,"creada_por"?: string | null,"estado"?: Database["public"]['Enums']["estado_invitacion"],"familia_id": string,"id"?: string,"rol": Database["public"]['Enums']["rol"],"vence_en"?: string
                  }
                  Update: {
                    "aceptada_por"?: string | null,"codigo"?: string,"creada_en"?: string,"creada_por"?: string | null,"estado"?: Database["public"]['Enums']["estado_invitacion"],"familia_id"?: string,"id"?: string,"rol"?: Database["public"]['Enums']["rol"],"vence_en"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitacion_aceptada_por_fkey"
      columns: ["aceptada_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitacion_creada_por_fkey"
      columns: ["creada_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitacion_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    }
                  ]
                },"liquidacion": {
                  Row: {
                    "creado_en": string,"creado_por": string | null,"familia_id": string,"fecha": string,"id": string,"moneda": string,"monto_centavos": number,"paga_id": string,"recibe_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"creado_por"?: string | null,"familia_id": string,"fecha"?: string,"id"?: string,"moneda"?: string,"monto_centavos": number,"paga_id": string,"recibe_id": string
                  }
                  Update: {
                    "creado_en"?: string,"creado_por"?: string | null,"familia_id"?: string,"fecha"?: string,"id"?: string,"moneda"?: string,"monto_centavos"?: number,"paga_id"?: string,"recibe_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "liquidacion_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "liquidacion_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "liquidacion_paga_id_fkey"
      columns: ["paga_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "liquidacion_recibe_id_fkey"
      columns: ["recibe_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"lista": {
                  Row: {
                    "creado_en": string,"duenio_id": string,"familia_id": string | null,"id": string,"nombre": string,"tipo": Database["public"]['Enums']["tipo_lista"],"visibilidad": Database["public"]['Enums']["visibilidad"]
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"duenio_id": string,"familia_id"?: string | null,"id"?: string,"nombre": string,"tipo"?: Database["public"]['Enums']["tipo_lista"],"visibilidad"?: Database["public"]['Enums']["visibilidad"]
                  }
                  Update: {
                    "creado_en"?: string,"duenio_id"?: string,"familia_id"?: string | null,"id"?: string,"nombre"?: string,"tipo"?: Database["public"]['Enums']["tipo_lista"],"visibilidad"?: Database["public"]['Enums']["visibilidad"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "lista_duenio_id_fkey"
      columns: ["duenio_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "lista_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    }
                  ]
                },"membresia": {
                  Row: {
                    "desde": string,"division_predeterminada": Json | null,"familia_id": string,"rol": Database["public"]['Enums']["rol"],"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "desde"?: string,"division_predeterminada"?: Json | null,"familia_id": string,"rol": Database["public"]['Enums']["rol"],"usuario_id": string
                  }
                  Update: {
                    "desde"?: string,"division_predeterminada"?: Json | null,"familia_id"?: string,"rol"?: Database["public"]['Enums']["rol"],"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "membresia_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "membresia_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: true
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"movimiento": {
                  Row: {
                    "creado_en": string,"cuenta_id": string,"fecha": string,"gasto_id": string | null,"id": string,"monto_centavos": number,"nota": string | null,"tipo": Database["public"]['Enums']["tipo_movimiento"],"transferencia_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"cuenta_id": string,"fecha"?: string,"gasto_id"?: string | null,"id"?: string,"monto_centavos": number,"nota"?: string | null,"tipo": Database["public"]['Enums']["tipo_movimiento"],"transferencia_id"?: string | null
                  }
                  Update: {
                    "creado_en"?: string,"cuenta_id"?: string,"fecha"?: string,"gasto_id"?: string | null,"id"?: string,"monto_centavos"?: number,"nota"?: string | null,"tipo"?: Database["public"]['Enums']["tipo_movimiento"],"transferencia_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "movimiento_cuenta_id_fkey"
      columns: ["cuenta_id"]
isOneToOne: false
      referencedRelation: "cuenta_compartida"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movimiento_gasto_id_fkey"
      columns: ["gasto_id"]
isOneToOne: true
      referencedRelation: "gasto"
      referencedColumns: ["id"]
    }
                  ]
                },"movimiento_personal": {
                  Row: {
                    "categoria": string | null,"creado_en": string,"fecha": string,"id": string,"moneda": string,"monto_centavos": number,"nota": string | null,"tipo": Database["public"]['Enums']["ingreso_gasto"],"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "categoria"?: string | null,"creado_en"?: string,"fecha"?: string,"id"?: string,"moneda"?: string,"monto_centavos": number,"nota"?: string | null,"tipo": Database["public"]['Enums']["ingreso_gasto"],"usuario_id": string
                  }
                  Update: {
                    "categoria"?: string | null,"creado_en"?: string,"fecha"?: string,"id"?: string,"moneda"?: string,"monto_centavos"?: number,"nota"?: string | null,"tipo"?: Database["public"]['Enums']["ingreso_gasto"],"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "movimiento_personal_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"nota": {
                  Row: {
                    "actualizado_en": string,"contenido": NonNullable<Json>,"creado_en": string,"duenio_id": string,"familia_id": string | null,"fijada": boolean,"id": string,"titulo": string,"visibilidad": Database["public"]['Enums']["visibilidad"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"contenido"?: NonNullable<Json>,"creado_en"?: string,"duenio_id": string,"familia_id"?: string | null,"fijada"?: boolean,"id"?: string,"titulo"?: string,"visibilidad"?: Database["public"]['Enums']["visibilidad"]
                  }
                  Update: {
                    "actualizado_en"?: string,"contenido"?: NonNullable<Json>,"creado_en"?: string,"duenio_id"?: string,"familia_id"?: string | null,"fijada"?: boolean,"id"?: string,"titulo"?: string,"visibilidad"?: Database["public"]['Enums']["visibilidad"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "nota_duenio_id_fkey"
      columns: ["duenio_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "nota_familia_id_fkey"
      columns: ["familia_id"]
isOneToOne: false
      referencedRelation: "familia"
      referencedColumns: ["id"]
    }
                  ]
                },"preferencia_aviso": {
                  Row: {
                    "activo": boolean,"tipo": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activo"?: boolean,"tipo": string,"usuario_id": string
                  }
                  Update: {
                    "activo"?: boolean,"tipo"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "preferencia_aviso_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"recordatorio": {
                  Row: {
                    "anticipacion": string,"cuenta_por_pagar_id": string | null,"enviado": boolean,"enviar_en": string,"evento_id": string | null,"id": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "anticipacion"?: string,"cuenta_por_pagar_id"?: string | null,"enviado"?: boolean,"enviar_en": string,"evento_id"?: string | null,"id"?: string,"usuario_id": string
                  }
                  Update: {
                    "anticipacion"?: string,"cuenta_por_pagar_id"?: string | null,"enviado"?: boolean,"enviar_en"?: string,"evento_id"?: string | null,"id"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recordatorio_cuenta_por_pagar_id_fkey"
      columns: ["cuenta_por_pagar_id"]
isOneToOne: false
      referencedRelation: "cuenta_por_pagar"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordatorio_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "evento"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recordatorio_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "usuario"
      referencedColumns: ["id"]
    }
                  ]
                },"usuario": {
                  Row: {
                    "color": Database["public"]['Enums']["color_integrante"] | null,"creado_en": string,"dado_de_baja_en": string | null,"fecha_nacimiento": string | null,"foto_ruta": string | null,"id": string,"nombre": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: Database["public"]['Enums']["color_integrante"] | null,"creado_en"?: string,"dado_de_baja_en"?: string | null,"fecha_nacimiento"?: string | null,"foto_ruta"?: string | null,"id": string,"nombre"?: string
                  }
                  Update: {
                    "color"?: Database["public"]['Enums']["color_integrante"] | null,"creado_en"?: string,"dado_de_baja_en"?: string | null,"fecha_nacimiento"?: string | null,"foto_ruta"?: string | null,"id"?: string,"nombre"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "aceptar_invitacion":
{ Args: { "p_codigo": string }; Returns: Json
                           },
"avisos_por_enviar":
{ Args: { "p_limite"?: number }; Returns: {
              "aviso_id": string,"cuerpo": string,"datos": Json,"dispositivos": Json,"titulo": string
            }[]
                           },
"avisos_por_revisar":
{ Args: { "p_limite"?: number }; Returns: {
              "ticket": string
            }[]
                           },
"avisos_preparar":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"avisos_registrar_envios":
{ Args: { "p_envios": Json }; Returns: undefined
                           },
"avisos_registrar_recibos":
{ Args: { "p_recibos": Json }; Returns: undefined
                           },
"buscar":
{ Args: { "limite"?: number,"texto": string }; Returns: Json
                           },
"cambiar_rol":
{ Args: { "p_rol": Database["public"]['Enums']["rol"],"p_usuario": string }; Returns: undefined
                           },
"cancelar_invitacion":
{ Args: { "p_id": string }; Returns: undefined
                           },
"comparte_familia":
{ Args: { "p_otro": string }; Returns: boolean
                           },
"crear_familia":
{ Args: { "p_nombre": string,"p_zona_horaria"?: string }; Returns: string
                           },
"crear_invitacion":
{ Args: { "p_rol"?: Database["public"]['Enums']["rol"] }; Returns: {
              "codigo": string,"id": string,"vence_en": string
            }[]
                           },
"dar_dinero":
{ Args: { "p_concepto": string,"p_familia": string,"p_fecha": string,"p_id": string,"p_menor": string,"p_monto": number }; Returns: Json
                           },
"deshacer_pago":
{ Args: { "p_id": string }; Returns: Json
                           },
"dinero_menor":
{ Args: { "p_familia": string,"p_menor": string }; Returns: {
              "asignado_centavos": number,"gastado_centavos": number,"saldo_centavos": number
            }[]
                           },
"es_admin":
{ Args: { "p_familia": string }; Returns: boolean
                           },
"es_adulto":
{ Args: { "p_familia": string }; Returns: boolean
                           },
"es_miembro":
{ Args: { "p_familia": string }; Returns: boolean
                           },
"guardar_cuenta_por_pagar":
{ Args: { "p_aviso_dias": number,"p_familia": string,"p_fecha_limite": string,"p_id": string,"p_monto": number,"p_nombre": string,"p_nuevo": boolean,"p_regla": string }; Returns: Json
                           },
"guardar_evento":
{ Args: { "p_anticipacion": string,"p_familia": string,"p_fin": string,"p_id": string,"p_inicio": string,"p_regla": string,"p_tipo": Database["public"]['Enums']["tipo_evento"],"p_titulo": string,"p_todo_el_dia": boolean,"p_visibilidad": Database["public"]['Enums']["visibilidad"] }; Returns: Json
                           },
"guardar_gasto":
{ Args: { "p_beneficiario": string,"p_categoria": string,"p_cuenta"?: Json,"p_division"?: Json,"p_familia": string,"p_fecha": string,"p_id": string,"p_monto": number,"p_nota": string,"p_nuevo": boolean,"p_pago": string }; Returns: Json
                           },
"guardar_liquidacion":
{ Args: { "p_familia": string,"p_fecha": string,"p_id": string,"p_monto": number,"p_paga": string,"p_recibe": string }; Returns: Json
                           },
"guardar_movimiento":
{ Args: { "p_cuenta": string,"p_fecha": string,"p_id": string,"p_monto": number,"p_nota": string,"p_tipo": Database["public"]['Enums']["tipo_movimiento"] }; Returns: Json
                           },
"mi_familia":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"mi_rol":
{ Args: { "p_familia": string }; Returns: Database["public"]['Enums']["rol"]
                           },
"pagar_cuenta":
{ Args: { "p_categoria": string,"p_cuenta": string,"p_fecha": string,"p_gasto": string,"p_id": string,"p_monto": number,"p_pago": string,"p_registrar_gasto": boolean }; Returns: Json
                           },
"quitar_miembro":
{ Args: { "p_usuario": string }; Returns: undefined
                           },
"registrar_compra":
{ Args: { "p_articulos": (string)[],"p_beneficiario": string,"p_categoria": string,"p_division"?: Json,"p_fecha": string,"p_id": string,"p_lista": string,"p_monto": number,"p_nota": string,"p_pago": string }; Returns: Json
                           },
"registrar_dispositivo":
{ Args: { "p_plataforma": string,"p_token": string }; Returns: undefined
                           },
"resumen_gastos":
{ Args: { "p_familia": string,"p_hoy": string }; Returns: {
              "anterior_centavos": number,"total_centavos": number
            }[]
                           },
"resumen_por_pagar":
{ Args: { "p_familia": string,"p_hoy": string }; Returns: {
              "estado": Database["public"]['Enums']["estado_cxp"],"fecha_limite": string,"id": string,"monto_centavos": number,"nombre": string
            }[]
                           },
"saldos_cuentas":
{ Args: { "p_familia": string }; Returns: {
              "cuenta_id": string,"saldo_centavos": number
            }[]
                           },
"saldos_familia":
{ Args: { "p_familia": string }; Returns: {
              "acreedor_id": string,"debe_id": string,"monto_centavos": number
            }[]
                           },
"transferir":
{ Args: { "p_destino": string,"p_fecha": string,"p_id": string,"p_monto": number,"p_nota": string,"p_origen": string }; Returns: Json
                           }
          }
          Enums: {
            "color_integrante": "azul"|"morado"|"rosa"|"naranja"|"verde"|"turquesa"|"cafe"|"olivo","estado_cxp": "pendiente"|"pagada"|"vencida","estado_invitacion": "vigente"|"aceptada"|"vencida"|"cancelada","ingreso_gasto": "ingreso"|"gasto","rol": "administrador"|"miembro"|"menor","tipo_evento": "evento"|"cita"|"cumpleanios","tipo_lista": "compras"|"tareas"|"peliculas"|"otra","tipo_movimiento": "deposito"|"retiro"|"transferencia_entrada"|"transferencia_salida","visibilidad": "familiar"|"personal"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "color_integrante": ["azul", "morado", "rosa", "naranja", "verde", "turquesa", "cafe", "olivo"],"estado_cxp": ["pendiente", "pagada", "vencida"],"estado_invitacion": ["vigente", "aceptada", "vencida", "cancelada"],"ingreso_gasto": ["ingreso", "gasto"],"rol": ["administrador", "miembro", "menor"],"tipo_evento": ["evento", "cita", "cumpleanios"],"tipo_lista": ["compras", "tareas", "peliculas", "otra"],"tipo_movimiento": ["deposito", "retiro", "transferencia_entrada", "transferencia_salida"],"visibilidad": ["familiar", "personal"]
          }
        }
} as const
