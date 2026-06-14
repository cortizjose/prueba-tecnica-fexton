import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { productSchema } from "../../../../lib/validations";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const product = await prisma.product.findFirst({
      where: { id, activo: true },
    });

    if (!product) {
      return NextResponse.json(
        { error: true, message: "Producto no encontrado" },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: product }, { status: 200 });
  } catch (error) {
    console.error("[GET_PRODUCT_ID]", error);
    return NextResponse.json(
      { error: true, message: "Error al obtener el producto" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const productExists = await prisma.product.findFirst({
      where: { id, activo: true },
    });

    if (!productExists) {
      return NextResponse.json(
        { error: true, message: "Producto no encontrado" },
        { status: 404 }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: true, message: "JSON inválido" },
        { status: 400 }
      );
    }

    const validation = productSchema.partial().safeParse(body);

    if (!validation.success) {
      const error = validation.error.issues[0];
      return NextResponse.json(
        { error: true, message: error.message, field: error.path[0] },
        { status: 400 }
      );
    }

    const updatedProduct = await prisma.product.update({
      where: { id },
      data: validation.data,
    });

    return NextResponse.json({ data: updatedProduct }, { status: 200 });
  } catch (error) {
    console.error("[PUT_PRODUCT]", error);
    return NextResponse.json(
      { error: true, message: "Error al actualizar el producto" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const productExists = await prisma.product.findFirst({
      where: { id, activo: true },
    });

    if (!productExists) {
      return NextResponse.json(
        { error: true, message: "Producto no encontrado" },
        { status: 404 }
      );
    }

    // Soft delete: solo actualiza el estado, no borra el registro
    await prisma.product.update({
      where: { id },
      data: { activo: false },
    });

    return NextResponse.json(
      { data: { success: true, message: "Producto eliminado (soft delete)" } },
      { status: 200 }
    );
  } catch (error) {
    console.error("[DELETE_PRODUCT]", error);
    return NextResponse.json(
      { error: true, message: "Error al eliminar el producto" },
      { status: 500 }
    );
  }
}
